/**
 * AI Scanner core: scores markets from recent last digits and builds a Bot Builder strategy.
 * The "AI" here is a statistical ranking of recent digit behaviour. It cannot predict ticks,
 * and Deriv synthetic digits are random, so a high score is not a guarantee of anything.
 */

export const SCAN_MARKETS = [
    { symbol: 'R_10', name: 'Volatility 10 Index' },
    { symbol: 'R_25', name: 'Volatility 25 Index' },
    { symbol: 'R_50', name: 'Volatility 50 Index' },
    { symbol: 'R_75', name: 'Volatility 75 Index' },
    { symbol: 'R_100', name: 'Volatility 100 Index' },
    { symbol: '1HZ10V', name: 'Volatility 10 (1s) Index' },
    { symbol: '1HZ15V', name: 'Volatility 15 (1s) Index' },
    { symbol: '1HZ25V', name: 'Volatility 25 (1s) Index' },
    { symbol: '1HZ30V', name: 'Volatility 30 (1s) Index' },
    { symbol: '1HZ50V', name: 'Volatility 50 (1s) Index' },
    { symbol: '1HZ75V', name: 'Volatility 75 (1s) Index' },
    { symbol: '1HZ90V', name: 'Volatility 90 (1s) Index' },
    { symbol: '1HZ100V', name: 'Volatility 100 (1s) Index' },
];

export type TFamilyId = 'evenodd' | 'ov1un8' | 'ov2un7' | 'ov3un6' | 'ov4un5';

export type TCandidate = {
    family: TFamilyId;
    label: string;
    type: 'DIGITEVEN' | 'DIGITODD' | 'DIGITOVER' | 'DIGITUNDER';
    barrier?: number;
    /** Chance of winning in theory (uniform digits). */
    theory: number;
    wins: (digit: number) => boolean;
};

export const FAMILY_LABELS: Record<TFamilyId, string> = {
    evenodd: 'Even / Odd',
    ov1un8: 'Over 1 / Under 8',
    ov2un7: 'Over 2 / Under 7',
    ov3un6: 'Over 3 / Under 6',
    ov4un5: 'Over 4 / Under 5',
};

const over = (family: TFamilyId, n: number): TCandidate => ({
    family,
    label: `Over ${n}`,
    type: 'DIGITOVER',
    barrier: n,
    theory: (9 - n) / 10,
    wins: d => d > n,
});
const under = (family: TFamilyId, n: number): TCandidate => ({
    family,
    label: `Under ${n}`,
    type: 'DIGITUNDER',
    barrier: n,
    theory: n / 10,
    wins: d => d < n,
});

export const CANDIDATES: TCandidate[] = [
    { family: 'evenodd', label: 'Even', type: 'DIGITEVEN', theory: 0.5, wins: d => d % 2 === 0 },
    { family: 'evenodd', label: 'Odd', type: 'DIGITODD', theory: 0.5, wins: d => d % 2 === 1 },
    over('ov1un8', 1),
    under('ov1un8', 8),
    over('ov2un7', 2),
    under('ov2un7', 7),
    over('ov3un6', 3),
    under('ov3un6', 6),
    over('ov4un5', 4),
    under('ov4un5', 5),
];

export type TScanResult = {
    family: TFamilyId;
    symbol: string;
    name: string;
    candidate: TCandidate;
    rate: number; // share of wins in the full window (0-1)
    recent_rate: number; // share of wins in the last 20 ticks (0-1)
    score: number;
};

const share = (digits: number[], wins: (d: number) => boolean) =>
    digits.length ? digits.filter(wins).length / digits.length : 0;

/** z-score of an observed win rate against the theoretical one, so different payouts compare fairly. */
const zScore = (observed: number, theory: number, n: number) =>
    n > 0 ? (observed - theory) / Math.sqrt((theory * (1 - theory)) / n) : 0;

export const digitsFromPrices = (prices: number[], pip_size: number): number[] =>
    prices.map(price => Number(price.toFixed(pip_size).slice(-1)));

export const scoreCandidate = (digits: number[], candidate: TCandidate) => {
    const recent = digits.slice(-20);
    const rate = share(digits, candidate.wins);
    const recent_rate = share(recent, candidate.wins);
    const score = zScore(rate, candidate.theory, digits.length) + 0.5 * zScore(recent_rate, candidate.theory, recent.length);
    return { rate, recent_rate, score };
};

/** For every family, the single best market and side across all scanned markets. */
export const rankFamilies = (feeds: Map<string, number[]>, min_ticks = 50): TScanResult[] => {
    const best = new Map<TFamilyId, TScanResult>();
    feeds.forEach((digits, symbol) => {
        if (digits.length < min_ticks) return;
        const name = SCAN_MARKETS.find(m => m.symbol === symbol)?.name ?? symbol;
        CANDIDATES.forEach(candidate => {
            const { rate, recent_rate, score } = scoreCandidate(digits, candidate);
            const current = best.get(candidate.family);
            if (!current || score > current.score) {
                best.set(candidate.family, { family: candidate.family, symbol, name, candidate, rate, recent_rate, score });
            }
        });
    });
    return (Object.keys(FAMILY_LABELS) as TFamilyId[]).flatMap(family => {
        const result = best.get(family);
        return result ? [result] : [];
    });
};

export const pickBest = (results: TScanResult[]): TScanResult | null =>
    results.reduce<TScanResult | null>((top, item) => (!top || item.score > top.score ? item : top), null);

/* ------------------------------ Bot Builder strategy ------------------------------ */

export type TBotSettings = {
    stake: number;
    stop_after_wins: number;
    stop_loss: number;
    martingale: number;
};

export const DEFAULT_SETTINGS: TBotSettings = { stake: 0.5, stop_after_wins: 4, stop_loss: 30, martingale: 2 };

const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const buildBotXml = (result: TScanResult, settings: TBotSettings): string => {
    let n = 0;
    const id = () => `sc${++n}`;
    const VARS = ['Stake', 'CurrentStake', 'Martingale', 'Wins', 'TargetWins', 'StopLoss'];
    const vref = (name: string) => `<field name="VAR" id="var_${name}" variabletype="">${name}</field>`;
    const num = (value: number) => `<block type="math_number" id="${id()}"><field name="NUM">${value}</field></block>`;
    const get = (name: string) => `<block type="variables_get" id="${id()}">${vref(name)}</block>`;
    const set = (name: string, value: string, next = '') =>
        `<block type="variables_set" id="${id()}">${vref(name)}<value name="VALUE">${value}</value>${next ? `<next>${next}</next>` : ''}</block>`;
    const notify = (kind: 'success' | 'error', sound: string, text: string) =>
        `<block type="notify" id="${id()}"><field name="NOTIFICATION_TYPE">${kind}</field><field name="NOTIFICATION_SOUND">${sound}</field><value name="MESSAGE"><shadow type="text" id="${id()}"><field name="TEXT">${esc(text)}</field></shadow></value></block>`;

    const { candidate } = result;
    const is_over_under = candidate.type === 'DIGITOVER' || candidate.type === 'DIGITUNDER';

    const variables = VARS.map(v => `<variable type="" id="var_${v}" islocal="false" iscloud="false">${v}</variable>`).join('');

    const init = [
        ['Stake', settings.stake],
        ['CurrentStake', settings.stake],
        ['Martingale', settings.martingale],
        ['Wins', 0],
        ['TargetWins', settings.stop_after_wins],
        ['StopLoss', settings.stop_loss],
    ] as const;
    const initialization = init.reduceRight((next, [name, value]) => set(name, num(value), next), '');

    const prediction = is_over_under
        ? `<value name="PREDICTION"><shadow type="math_number_positive" id="${id()}"><field name="NUM">${candidate.barrier}</field></shadow></value>`
        : '';
    const trade_options = `<block type="trade_definition_tradeoptions" id="${id()}"><mutation has_first_barrier="false" has_second_barrier="false" has_prediction="${is_over_under}"></mutation><field name="DURATIONTYPE_LIST">t</field><field name="CURRENCY_LIST">USD</field><value name="DURATION"><shadow type="math_number" id="${id()}"><field name="NUM">1</field></shadow></value><value name="AMOUNT"><shadow type="math_number" id="${id()}"><field name="NUM">${settings.stake}</field></shadow>${get('CurrentStake')}</value>${prediction}</block>`;

    const market_blocks = `<block type="trade_definition_market" id="${id()}" deletable="false" movable="false"><field name="MARKET_LIST">synthetic_index</field><field name="SUBMARKET_LIST">random_index</field><field name="SYMBOL_LIST">${result.symbol}</field><next><block type="trade_definition_tradetype" id="${id()}" deletable="false" movable="false"><field name="TRADETYPECAT_LIST">digits</field><field name="TRADETYPE_LIST">${is_over_under ? 'overunder' : 'evenodd'}</field><next><block type="trade_definition_contracttype" id="${id()}" deletable="false" movable="false"><field name="TYPE_LIST">both</field><next><block type="trade_definition_candleinterval" id="${id()}" deletable="false" movable="false"><field name="CANDLEINTERVAL_LIST">60</field><next><block type="trade_definition_restartbuysell" id="${id()}" deletable="false" movable="false"><field name="TIME_MACHINE_ENABLED">FALSE</field><next><block type="trade_definition_restartonerror" id="${id()}" deletable="false" movable="false"><field name="RESTARTONERROR">TRUE</field></block></next></block></next></block></next></block></next></block></next></block>`;

    const trade_definition = `<block type="trade_definition" id="${id()}" x="0" y="0"><statement name="TRADE_OPTIONS">${market_blocks}</statement><statement name="INITIALIZATION">${initialization}</statement><statement name="SUBMARKET">${trade_options}</statement></block>`;

    // Win: count it and reset the stake. Loss: multiply the stake by the martingale.
    const win_branch = set('Wins', `<block type="math_arithmetic" id="${id()}"><field name="OP">ADD</field><value name="A">${get('Wins')}</value><value name="B">${num(1)}</value></block>`, set('CurrentStake', get('Stake')));
    const loss_branch = set('CurrentStake', `<block type="math_arithmetic" id="${id()}"><field name="OP">MULTIPLY</field><value name="A">${get('CurrentStake')}</value><value name="B">${get('Martingale')}</value></block>`);
    const check_result = `<block type="controls_if" id="${id()}"><mutation else="1"></mutation><value name="IF0"><block type="contract_check_result" id="${id()}"><field name="CHECK_RESULT">win</field></block></value><statement name="DO0">${win_branch}</statement><statement name="ELSE">${loss_branch}</statement>`;
    const stop_rules = `<block type="controls_if" id="${id()}"><mutation elseif="1" else="1"></mutation><value name="IF0"><block type="logic_compare" id="${id()}"><field name="OP">GTE</field><value name="A">${get('Wins')}</value><value name="B">${get('TargetWins')}</value></block></value><statement name="DO0">${notify('success', 'earned-money', `AI Scanner: ${settings.stop_after_wins} wins reached, bot stopped`)}</statement><value name="IF1"><block type="logic_compare" id="${id()}"><field name="OP">LTE</field><value name="A"><block type="total_profit" id="${id()}"></block></value><value name="B"><block type="math_arithmetic" id="${id()}"><field name="OP">MINUS</field><value name="A">${num(0)}</value><value name="B">${get('StopLoss')}</value></block></value></block></value><statement name="DO1">${notify('error', 'error', 'AI Scanner: stop loss hit, bot stopped')}</statement><statement name="ELSE"><block type="trade_again" id="${id()}"></block></statement></block>`;
    const after_purchase = `<block type="after_purchase" id="${id()}" x="700" y="0"><statement name="AFTERPURCHASE_STACK">${check_result}<next>${stop_rules}</next></block></statement></block>`;

    const before_purchase = `<block type="before_purchase" id="${id()}" x="0" y="800"><statement name="BEFOREPURCHASE_STACK"><block type="purchase" id="${id()}"><field name="PURCHASE_LIST">${candidate.type}</field></block></statement></block>`;

    return `<xml xmlns="http://www.w3.org/1999/xhtml" collection="false" is_dbot="true"><variables>${variables}</variables>${trade_definition}${after_purchase}${before_purchase}</xml>`;
};

export const botName = (result: TScanResult) => `AI Scanner ${result.candidate.label} ${result.symbol}`;

/** Best market and side for one scan type, from the markets that were scanned. */
export const bestForFamily = (feeds: Map<string, number[]>, family: TFamilyId, min_ticks = 50): TScanResult | null =>
    rankFamilies(feeds, min_ticks).find(result => result.family === family) ?? null;

export const SIGNAL_VALID_SECONDS = 120;
