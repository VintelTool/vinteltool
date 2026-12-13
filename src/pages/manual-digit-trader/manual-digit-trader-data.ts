export type TMarket = { name: string; short: string; symbol: string };

// Deriv continuous volatility indices, in the order shown in the selector (100 (1s) first, then downwards).
export const MARKETS: TMarket[] = [
    { symbol: '1HZ100V', name: 'Volatility 100 (1s) Index', short: '100' },
    { symbol: 'R_100', name: 'Volatility 100 Index', short: '100' },
    { symbol: '1HZ90V', name: 'Volatility 90 (1s) Index', short: '90' },
    { symbol: '1HZ75V', name: 'Volatility 75 (1s) Index', short: '75' },
    { symbol: 'R_75', name: 'Volatility 75 Index', short: '75' },
    { symbol: '1HZ50V', name: 'Volatility 50 (1s) Index', short: '50' },
    { symbol: 'R_50', name: 'Volatility 50 Index', short: '50' },
    { symbol: '1HZ30V', name: 'Volatility 30 (1s) Index', short: '30' },
    { symbol: '1HZ25V', name: 'Volatility 25 (1s) Index', short: '25' },
    { symbol: 'R_25', name: 'Volatility 25 Index', short: '25' },
    { symbol: '1HZ15V', name: 'Volatility 15 (1s) Index', short: '15' },
    { symbol: '1HZ10V', name: 'Volatility 10 (1s) Index', short: '10' },
    { symbol: 'R_10', name: 'Volatility 10 Index', short: '10' },
];

export type TLevel = 'Beginner' | 'Intermediate' | 'Pro' | 'Auto';
export type TPair = readonly [number, number]; // [Over barrier, Under barrier]

export const LEVELS: Record<TLevel, readonly TPair[]> = {
    Beginner: [
        [1, 8],
        [2, 7],
    ],
    Intermediate: [
        [2, 7],
        [3, 6],
    ],
    Pro: [
        [3, 6],
        [4, 5],
    ],
    Auto: [
        [1, 8],
        [2, 7],
        [3, 6],
        [4, 5],
    ],
};

export const STRATEGY_MAP: { level: Exclude<TLevel, 'Auto'>; pairs: TPair[] }[] = [
    { level: 'Beginner', pairs: [...LEVELS.Beginner] },
    { level: 'Intermediate', pairs: [...LEVELS.Intermediate] },
    { level: 'Pro', pairs: [...LEVELS.Pro] },
];

export const DIGIT_WINDOW = 1000; // digit probabilities use the last 1000 ticks
export const SPARK_POINTS = 60;
export const RESULT_OVERLAY_MS = 1500;
export const MIN_STAKE = 0.35;
export const MAX_DURATION = 10;

export const getDigit = (price: number, decimals: number) => Number(price.toFixed(decimals).slice(-1));

export const errorMessage = (error: unknown): string => {
    const e = error as { error?: { message?: string }; message?: string } | undefined;
    return e?.error?.message || e?.message || 'Something went wrong. Please try again.';
};
