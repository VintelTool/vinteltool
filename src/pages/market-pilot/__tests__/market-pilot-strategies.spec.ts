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
