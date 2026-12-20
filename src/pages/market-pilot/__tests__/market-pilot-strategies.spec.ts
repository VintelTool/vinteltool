import {
    getDigitsFromPrices,
    MARKET_PILOT_STRATEGIES,
    pickBestMarket,
} from '../market-pilot-strategies';
import type { TMarketPilotFeed } from '../market-pilot-strategies';

describe('MarketPilot strategies', () => {
    it('extracts the final quote digit at the symbol precision', () => {
        expect(getDigitsFromPrices([12.345, 12.34, 12.349], 3)).toEqual([5, 0, 9]);
    });

    it('rejects missing or invalid precision metadata', () => {
        expect(() => getDigitsFromPrices([12.34], Number.NaN)).toThrow('valid pip size');
    });

    it('keeps Over 1 and selects the market with the strongest recent scarcity of 0/1 digits', () => {
        const baseline = [...Array(20).fill(0), ...Array(60).fill(5)];
        const feeds = new Map<string, TMarketPilotFeed>([
            ['not_reversed', { digits: [...baseline, ...[0, 1, 0, 1, 0, 1, ...Array(14).fill(5)]], prices: Array(100).fill(1) }],
            ['qualified_lower', { digits: [...baseline, ...[0, 1, 0, ...Array(17).fill(5)]], prices: Array(100).fill(1) }],
            ['qualified_best', { digits: [...baseline, ...Array(20).fill(5)], prices: Array(100).fill(1) }],
        ]);

        expect(MARKET_PILOT_STRATEGIES[0].initial).toEqual({ type: 'DIGITOVER', barrier: 1, label: 'Over 1' });
        expect(pickBestMarket(feeds, MARKET_PILOT_STRATEGIES[0])).toBe('qualified_best');
    });

    it('does not select a market unless low digits are rarer in the latest 20 than the preceding 80', () => {
        const baseline = [...Array(10).fill(0), ...Array(70).fill(5)];
        const feeds = new Map<string, TMarketPilotFeed>([
            ['same_frequency', { digits: [...baseline, ...[0, 1, ...Array(18).fill(5)],], prices: Array(100).fill(1) }],
            ['more_low_digits', { digits: [...baseline, ...[0, 1, 0, 1, 0, ...Array(15).fill(5)]], prices: Array(100).fill(1) }],
        ]);

        expect(pickBestMarket(feeds, MARKET_PILOT_STRATEGIES[0])).toBeNull();
    });

    it('requires 100 digits to compare the latest 20 with the preceding 80', () => {
        const feeds = new Map<string, TMarketPilotFeed>([
            ['short_history', { digits: [...Array(40).fill(5), ...Array(10).fill(0)], prices: Array(50).fill(1) }],
        ]);

        expect(pickBestMarket(feeds, MARKET_PILOT_STRATEGIES[0])).toBeNull();
    });

    it('ranks qualifying feeds by the reversed low-digit frequency difference', () => {
        const baseline = [...Array(20).fill(0), ...Array(60).fill(5)];
        const best = [...baseline, ...Array(20).fill(5)];
        const other = [...baseline, ...[0, 1, ...Array(18).fill(5)]];
        const feeds = new Map<string, TMarketPilotFeed>([
            ['best', { digits: best, prices: Array(100).fill(1) }],
            ['other', { digits: other, prices: Array(100).fill(1) }],
        ]);

        expect(pickBestMarket(feeds, MARKET_PILOT_STRATEGIES[0])).toBe('best');
    });
});
