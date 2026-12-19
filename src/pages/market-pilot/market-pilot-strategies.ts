export type TMarketPilotContract = {
    type: 'DIGITOVER' | 'DIGITUNDER' | 'DIGITEVEN' | 'DIGITODD' | 'CALL' | 'PUT';
    barrier?: number;
    duration?: number;
    label: string;
};

export type TMarketPilotContext = {
    digits: number[];
    prices: number[];
};

export type TMarketPilotStrategy = {
    id: number;
    name: string;
    description: string;
    meta: string;
    initial: TMarketPilotContract;
    score: (all_digits: number[], recent_digits: number[], prices: number[]) => number;
    qualifies?: (digits: number[]) => boolean;
    select_top_ranked?: boolean;
    recovery: (context: TMarketPilotContext, state: { alternate: boolean }) => TMarketPilotContract;
};

export type TMarketPilotFeed = {
    digits: number[];
    prices: number[];
};

const share = (values: number[], predicate: (value: number) => boolean) =>
    values.length ? values.filter(predicate).length / values.length : 0;
const low = (value: number) => value <= 1;
const high = (value: number) => value >= 8;
const even = (value: number) => value % 2 === 0;
const parity = (is_even: boolean): TMarketPilotContract => ({
    type: is_even ? 'DIGITEVEN' : 'DIGITODD',
    label: is_even ? 'Even' : 'Odd',
});

const OVER_ONE: TMarketPilotContract = { type: 'DIGITOVER', barrier: 1, label: 'Over 1' };
const UNDER_EIGHT: TMarketPilotContract = { type: 'DIGITUNDER', barrier: 8, label: 'Under 8' };

export const MARKET_PILOT_STRATEGIES: TMarketPilotStrategy[] = [
    {
        id: 1,
        name: 'Low Digit Reversal',
        description:
            'Requires at least five 0 or 1 digits in the latest 20, compares that low-digit frequency with the preceding 80 digits, and ranks qualifying markets by the recent-versus-baseline difference before selecting the highest-ranked Over 1 setup. This filter is experimental and does not predict the next digit.',
        meta: 'Initial: Over 1 (at least 5 low digits in latest 20; compare with prior 80)',
        initial: OVER_ONE,
        qualifies: digits => digits.length >= 100 && digits.slice(-20).filter(low).length >= 5,
        select_top_ranked: true,
        score: (all_digits, recent_digits) =>
            share(recent_digits.slice(-20), low) - share(all_digits.slice(0, -20), low),
        recovery: context => parity(share(context.digits.slice(-5), even) < 0.5),
    },
    {
        id: 2,
        name: 'Upper Range Reversal',
        description:
            'Ranks markets by recent high digits and their 100-tick context, selecting the strongest Under 8 setup. Recovery uses the opposite half-range contract.',
        meta: 'Initial: Under 8 | Recovery: half-range',
        initial: UNDER_EIGHT,
        score: (all_digits, recent_digits) => share(recent_digits.slice(-10), high) - share(all_digits, high),
        recovery: context =>
            share(context.digits.slice(-5), value => value >= 5) >= 0.6
                ? { type: 'DIGITUNDER', barrier: 5, label: 'Under 5' }
                : { type: 'DIGITOVER', barrier: 4, label: 'Over 4' },
    },
    {
        id: 3,
        name: 'Digit Frequency',
        description:
            'Ranks low-digit frequency alongside the latest digits. Recovery follows an alternating-parity pattern.',
        meta: 'Initial: Over 1 | Recovery: alternating parity',
        initial: OVER_ONE,
        score: (all_digits, recent_digits) => -share(all_digits, low) - 0.5 * share(recent_digits.slice(-5), low),
        recovery: (_context, state) => {
            state.alternate = !state.alternate;
            return parity(state.alternate);
        },
    },
    {
        id: 4,
        name: 'Distribution Balance',
        description:
            'Compares recent high digits with the longer distribution to rank Under 8 setups. Recovery uses parity-frequency confirmation.',
        meta: 'Initial: Under 8 | Recovery: parity frequency',
        initial: UNDER_EIGHT,
        score: (all_digits, recent_digits) => share(all_digits, high) - share(recent_digits.slice(-20), high),
        recovery: context => parity(share(context.digits, even) < 0.5),
    },
    {
        id: 5,
        name: 'Momentum Trend',
        description:
            'Uses recent upward price movement and low-digit confirmation to select an Over 1 setup. Recovery follows short-term Rise/Fall movement.',
        meta: 'Initial: Over 1 | Recovery: Rise/Fall',
        initial: OVER_ONE,
        score: (_all_digits, recent_digits, prices) => {
            let upward_ticks = 0;
            for (let index = prices.length - 10; index < prices.length - 1; index++) {
                if (prices[index + 1] > prices[index]) upward_ticks++;
            }
            return upward_ticks / 9 + share(recent_digits.slice(-10), low);
        },
        recovery: context => {
            const recent_prices = context.prices.slice(-5);
            const is_rising = recent_prices[recent_prices.length - 1] >= recent_prices[0];
            return { type: is_rising ? 'CALL' : 'PUT', duration: 5, label: is_rising ? 'Rise' : 'Fall' };
        },
    },
];

export const getDigitsFromPrices = (prices: number[], pip_size: number): number[] => {
    if (!Number.isInteger(pip_size) || pip_size < 0 || pip_size > 20) {
        throw new Error('Market data is missing a valid pip size.');
    }

    return prices.map(price => Number(price.toFixed(pip_size).slice(-1)));
};

export const pickBestMarket = (
    feeds: Map<string, TMarketPilotFeed>,
    strategy: TMarketPilotStrategy,
    minimum_edge = 0.05
): string | null => {
    const ranked = Array.from(feeds.entries())
        .filter(([, feed]) => feed.digits.length >= 50)
        .filter(([, feed]) => !strategy.qualifies || strategy.qualifies(feed.digits))
        .map(([symbol, feed]) => ({
            symbol,
            score: strategy.score(feed.digits, feed.digits, feed.prices),
        }))
        .sort((left, right) => right.score - left.score);

    if (!ranked.length) return null;
    if (ranked.length === 1 || strategy.select_top_ranked) return ranked[0].symbol;

    const median_score = ranked[ranked.length >> 1].score;
    return ranked[0].score - median_score >= minimum_edge ? ranked[0].symbol : null;
};
