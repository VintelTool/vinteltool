import MarketPilotEngine from '../market-pilot-engine';
import type { TMarketPilotStrategy } from '../market-pilot-strategies';

const SYMBOLS = [
    'R_10', 'R_25', 'R_50', 'R_75', 'R_100', '1HZ10V', '1HZ15V', '1HZ25V', '1HZ30V', '1HZ50V', '1HZ75V', '1HZ90V',
    '1HZ100V',
];

const mockApiBase: any = {
    api: null,
    is_authorized: true,
    account_info: { loginid: 'VRTC1' },
    active_symbols: SYMBOLS.map(symbol => ({ underlying_symbol: symbol, pip_size: 0.01 })),
    pip_sizes: Object.fromEntries(SYMBOLS.map(symbol => [symbol, 2])),
};

jest.mock('@/external/bot-skeleton', () => ({ get api_base() { return mockApiBase; } }));

const strategy: TMarketPilotStrategy = {
    id: 99,
    name: 'test',
    description: '',
    meta: '',
    initial: { type: 'DIGITOVER', barrier: 1, label: 'Over 1' },
    score: (_digits, _recent, prices) => prices[0],
    recovery: () => ({ type: 'DIGITEVEN', label: 'Even' }),
};
const options = {
    account_id: 'VRTC1', balance: 100, currency: 'USD', multiplier: 2, stop_loss: 30, stake: 1, strategy,
    take_profit: 0.1,
};
const callbacks = () => ({
    onContract: jest.fn(), onFeedsReady: jest.fn(), onRunningChange: jest.fn(), onStatus: jest.fn(), onTrade: jest.fn(),
});
const deriv_error = (code: string, message: string) => Promise.reject({ error: { code, message }, msg_type: 'x' });

const makeApi = (handler: (request: any) => Promise<unknown>) => {
    const sent: any[] = [];
    return {
        sent,
        api: {
            connection: { readyState: WebSocket.OPEN },
            onMessage: () => ({ subscribe: () => ({ unsubscribe: jest.fn() }) }),
            send: jest.fn((request: any) => {
                sent.push(request);
                return handler(request);
            }),
        },
    };
};
const history = (symbol: string) => ({
    history: { prices: Array.from({ length: 100 }, (_v, i) => SYMBOLS.indexOf(symbol) * 10 + 100 + (i % 7) * 0.01) },
});
let sub_id = 0;

describe('MarketPilotEngine', () => {
    it('reads markets that the app already streams (AlreadySubscribed) and shows readable proposal errors', async () => {
        const { api, sent } = makeApi(request => {
            if (request.ticks_history) {
                if (request.subscribe && request.ticks_history === '1HZ100V') {
                    return deriv_error('AlreadySubscribed', 'You are already subscribed to 1HZ100V.');
                }
                return Promise.resolve({ ...history(request.ticks_history), subscription: request.subscribe ? { id: `s${++sub_id}` } : undefined });
            }
            if (request.proposal) return deriv_error('InputValidationFailed', 'Input validation failed: symbol, underlying_symbol');
            return Promise.resolve({});
        });
        mockApiBase.api = api;
        const cb = callbacks();

        await expect(new MarketPilotEngine().start(options, cb)).rejects.toThrow(
            'Input validation failed: symbol, underlying_symbol'
        );
        expect(cb.onFeedsReady).toHaveBeenCalledWith(13, 13, []);
        expect(sent.find(r => r.proposal)).toMatchObject({ underlying_symbol: '1HZ100V', contract_type: 'DIGITOVER', barrier: '1' });
        expect(sent.find(r => r.proposal)).not.toHaveProperty('symbol');
    });

    it('blocks the next stake when it would exceed the remaining stop-loss budget', async () => {
        const { api, sent } = makeApi(request => {
            if (request.ticks_history) return Promise.resolve({ ...history(request.ticks_history), subscription: { id: `l${++sub_id}` } });
            if (request.proposal) return Promise.resolve({ proposal: { id: 'loss-proposal', ask_price: 1 } });
            if (request.buy) return Promise.resolve({ buy: { contract_id: 901, transaction_id: 902 } });
            if (request.proposal_open_contract) {
                return Promise.resolve({
                    subscription: { id: 'loss-contract' },
                    proposal_open_contract: { contract_id: 901, is_sold: 1, profit: -1, transaction_ids: {} },
                });
            }
            return Promise.resolve({});
        });
        mockApiBase.api = api;
        const cb = callbacks();

        await new MarketPilotEngine().start({ ...options, stop_loss: 1.5 }, cb);

        expect(sent.filter(request => request.proposal)).toHaveLength(1);
        expect(sent.filter(request => request.buy)).toHaveLength(1);
        expect(cb.onStatus).toHaveBeenCalledWith(
            expect.stringContaining('would exceed the remaining loss limit of 0.50 USD')
        );
    });

    it('buys and settles a contract through the shared connection', async () => {
        const { api, sent } = makeApi(request => {
            if (request.ticks_history) return Promise.resolve({ ...history(request.ticks_history), subscription: { id: `t${++sub_id}` } });
            if (request.proposal) return Promise.resolve({ proposal: { id: 'p1', ask_price: 1 } });
            if (request.buy) return Promise.resolve({ buy: { contract_id: 555, transaction_id: 777 } });
            if (request.proposal_open_contract) {
                return Promise.resolve({
                    subscription: { id: 'c1' },
                    proposal_open_contract: { contract_id: 555, is_sold: 1, profit: 0.5, transaction_ids: {} },
                });
            }
            return Promise.resolve({});
        });
        mockApiBase.api = api;
        const cb = callbacks();

        await new MarketPilotEngine().start(options, cb);

        expect(sent.find(r => r.buy)).toEqual({ buy: 'p1', price: 1 });
        expect(cb.onTrade).toHaveBeenCalledWith(0.5);
        expect(cb.onStatus).toHaveBeenCalledWith('🎉 Congratulations 🥳 Take profit of 0.50 USD hit.');
        expect(cb.onContract).toHaveBeenCalledWith(expect.objectContaining({ contract_id: 555, transaction_ids: { buy: 777 } }));
        expect(cb.onRunningChange).toHaveBeenLastCalledWith(false);
        const forgotten = sent.filter(r => r.forget).map(r => r.forget);
        expect(forgotten).not.toContain('some-app-subscription');
    });
});
