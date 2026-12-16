import {
    bestForFamily,
    buildBotXml,
    CANDIDATES,
    DEFAULT_SETTINGS,
    digitsFromPrices,
    pickBest,
    rankFamilies,
    scoreCandidate,
} from '../scanner-core';

const parse = (xml: string) => {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
    return doc;
};
const fieldValues = (doc: Document, name: string) =>
    Array.from(doc.querySelectorAll(`field[name="${name}"]`)).map(f => f.textContent);

describe('scanner scoring', () => {
    it('reads the last digit using the pip size', () => {
        expect(digitsFromPrices([1234.56, 99.1, 5.07], 2)).toEqual([6, 0, 7]);
        expect(digitsFromPrices([1234.5], 1)).toEqual([5]);
    });

    it('rates a market full of the winning digit above a balanced one', () => {
        const over1 = CANDIDATES.find(c => c.label === 'Over 1')!;
        const balanced = Array.from({ length: 100 }, (_, i) => i % 10);
        const hot = Array.from({ length: 100 }, (_, i) => 2 + (i % 8)); // never 0 or 1
        expect(scoreCandidate(hot, over1).score).toBeGreaterThan(scoreCandidate(balanced, over1).score);
        expect(scoreCandidate(hot, over1).rate).toBe(1);
    });

    it('returns the best market for each family and picks the overall best', () => {
        const feeds = new Map<string, number[]>([
            ['R_10', Array.from({ length: 100 }, (_, i) => i % 10)],
            ['R_50', Array.from({ length: 100 }, (_, i) => 2 + (i % 8))],
        ]);
        const ranked = rankFamilies(feeds);
        expect(ranked).toHaveLength(5);
        expect(ranked.find(r => r.family === 'ov1un8')?.symbol).toBe('R_50');
        expect(pickBest(ranked)).not.toBeNull();
    });

    it('ignores markets without enough ticks', () => {
        expect(rankFamilies(new Map([['R_10', [1, 2, 3]]]))).toEqual([]);
    });
});

describe('bot XML', () => {
    const over = rankFamilies(new Map([['1HZ50V', Array.from({ length: 100 }, (_, i) => 2 + (i % 8))]])).find(
        r => r.family === 'ov1un8'
    )!;
    const even = rankFamilies(new Map([['R_25', Array.from({ length: 100 }, (_, i) => (i * 2) % 10)]])).find(
        r => r.family === 'evenodd'
    )!;

    it('is valid XML with the requested settings', () => {
        const doc = parse(buildBotXml(over, DEFAULT_SETTINGS));
        expect(fieldValues(doc, 'SYMBOL_LIST')).toEqual(['1HZ50V']);
        const numbers = fieldValues(doc, 'NUM');
        expect(numbers).toEqual(expect.arrayContaining(['0.5', '2', '4', '30']));
        expect(doc.querySelector('block[type="after_purchase"]')).not.toBeNull();
        expect(doc.querySelector('block[type="trade_again"]')).not.toBeNull();
    });

    it('builds an over/under contract with its barrier', () => {
        const doc = parse(buildBotXml(over, DEFAULT_SETTINGS));
        expect(fieldValues(doc, 'TRADETYPE_LIST')).toEqual(['overunder']);
        expect(fieldValues(doc, 'PURCHASE_LIST')).toEqual([over.candidate.type]);
        expect(doc.querySelector('mutation[has_prediction="true"]')).not.toBeNull();
    });

    it('builds an even/odd contract without a prediction', () => {
        const doc = parse(buildBotXml(even, DEFAULT_SETTINGS));
        expect(fieldValues(doc, 'TRADETYPE_LIST')).toEqual(['evenodd']);
        expect(doc.querySelector('mutation[has_prediction="false"]')).not.toBeNull();
        expect(doc.querySelector('value[name="PREDICTION"]')).toBeNull();
    });

    it('uses custom settings', () => {
        const doc = parse(buildBotXml(over, { stake: 1, stop_after_wins: 3, stop_loss: 10, martingale: 2.5 }));
        expect(fieldValues(doc, 'NUM')).toEqual(expect.arrayContaining(['1', '2.5', '3', '10']));
    });
});

describe('bestForFamily', () => {
    it('returns the best market for the chosen scan type only', () => {
        const feeds = new Map<string, number[]>([
            ['R_10', Array.from({ length: 100 }, (_, i) => i % 10)],
            ['R_50', Array.from({ length: 100 }, (_, i) => 2 + (i % 8))],
        ]);
        const result = bestForFamily(feeds, 'ov1un8');
        expect(result?.family).toBe('ov1un8');
        expect(result?.symbol).toBe('R_50');
        expect(bestForFamily(new Map(), 'evenodd')).toBeNull();
    });
});
