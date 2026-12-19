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

    it('selects the highest-ranked market only when its latest four digits are all greater than 1', () => {
        const feeds = new Map<string, TMarketPilotFeed>([
            ['not_qualified', { digits: [...Array(46).fill(5), 1, 9, 9, 9], prices: Array(50).fill(1) }],
            ['qualified_lower', { digits: [...Array(46).fill(5), 2, 2, 2, 2], prices: Array(50).fill(1) }],
            ['qualified_best', { digits: [...Array(46).fill(5), 8, 9, 7, 6], prices: Array(50).fill(1) }],
        ]);

        expect(pickBestMarket(feeds, MARKET_PILOT_STRATEGIES[0])).toBe('qualified_best');
    });

    it('does not select a market when no latest-four-digit setup qualifies', () => {
        const feeds = new Map<string, TMarketPilotFeed>([
            ['one_low', { digits: [...Array(46).fill(5), 2, 1, 8, 9], prices: Array(50).fill(1) }],
            ['another_low', { digits: [...Array(46).fill(5), 0, 8, 7, 9], prices: Array(50).fill(1) }],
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
