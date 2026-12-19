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

    it('selects the highest-ranked market when at least five of its latest 20 digits are 0 or 1', () => {
        const baseline = Array(80).fill(5);
        const feeds = new Map<string, TMarketPilotFeed>([
            ['not_qualified', { digits: [...baseline, ...Array(20).fill(5)], prices: Array(100).fill(1) }],
            ['qualified_lower', { digits: [...baseline, ...[0, 1, 2, 3, 4, ...Array(15).fill(5)]], prices: Array(100).fill(1) }],
            ['qualified_best', { digits: [...baseline, ...[0, 1, 0, 1, 0, ...Array(15).fill(5)]], prices: Array(100).fill(1) }],
        ]);

        expect(pickBestMarket(feeds, MARKET_PILOT_STRATEGIES[0])).toBe('qualified_best');
    });

    it('does not select a market when fewer than five of the latest 20 digits are 0 or 1', () => {
        const feeds = new Map<string, TMarketPilotFeed>([
            ['one_low', { digits: [...Array(80).fill(5), ...[0, 1, 2, 3, 4, ...Array(15).fill(5)]], prices: Array(100).fill(1) }],
            ['another_low', { digits: [...Array(80).fill(5), ...[0, 1, 2, 3, 4, ...Array(15).fill(5)]], prices: Array(100).fill(1) }],
        ]);

        expect(pickBestMarket(feeds, MARKET_PILOT_STRATEGIES[0])).toBeNull();
    });

    it('requires 100 digits to compare the latest 20 with the preceding 80', () => {
        const feeds = new Map<string, TMarketPilotFeed>([
            ['short_history', { digits: [...Array(40).fill(5), ...Array(10).fill(0)], prices: Array(50).fill(1) }],
        ]);

        expect(pickBestMarket(feeds, MARKET_PILOT_STRATEGIES[0])).toBeNull();
    });

    it('ranks supported feeds using the selected strategy', () => {
        const best_digits = [...Array(40).fill(9), ...Array(10).fill(0)];
        const other_digits = Array(50).fill(5);
        const feeds = new Map<string, TMarketPilotFeed>([
            ['best', { digits: best_digits, prices: Array(50).fill(1) }],
            ['other', { digits: other_digits, prices: Array(50).fill(1) }],
        ]);

        expect(pickBestMarket(feeds, MARKET_PILOT_STRATEGIES[0])).toBe('best');
    });
});
