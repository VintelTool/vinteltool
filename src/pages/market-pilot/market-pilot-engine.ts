import { api_base } from '@/external/bot-skeleton';
import type { TContractInfo } from '@/components/shared/utils/contract/contract-types';
import { getDigitsFromPrices, pickBestMarket } from './market-pilot-strategies';
import type { TMarketPilotContract, TMarketPilotFeed, TMarketPilotStrategy } from './market-pilot-strategies';

const MARKETS = [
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

type TApiError = { message?: string; code?: string };
type TApiResponse = {
    error?: TApiError;
    history?: { prices?: Array<number | string> };
    subscription?: { id?: number | string };
    proposal?: { id?: string; ask_price?: number | string };
    buy?: { contract_id?: number; transaction_id?: number };
    proposal_open_contract?: TContractInfo;
};
type TApiMessage = {
    msg_type?: string;
    subscription?: { id?: number | string };
    tick?: { symbol?: string; quote?: number | string };
    proposal_open_contract?: TContractInfo;
};
type TPendingContract = {
    transaction_id: number;
    subscription_id?: string;
    resolve: (result: { profit: number }) => void;
    reject: (error: Error) => void;
    timeout: ReturnType<typeof setTimeout>;
    is_complete: boolean;
};
type TCallbacks = {
    onContract: (contract: TContractInfo) => void;
    onFeedsReady: (available: number, total: number, failed: string[]) => void;
    onRunningChange: (is_running: boolean) => void;
    onStatus: (message: string) => void;
    onTrade: (profit: number) => void;
};
type TStartOptions = {
    account_id: string;
    balance: number;
    currency: string;
    multiplier: number;
    stop_loss: number;
    stake: number;
    strategy: TMarketPilotStrategy;
    take_profit: number;
};

const errorMessage = (error: unknown) => {
    if (error instanceof Error) return error.message;
    if (error && typeof error === 'object') {
        const nested = (error as { error?: TApiError }).error;
        const text = nested?.message || nested?.code || (error as TApiError).message || (error as TApiError).code;
        if (typeof text === 'string' && text) return text;
        try {
            return JSON.stringify(error);
        } catch {
            return 'Unknown Deriv error';
        }
    }
    return String(error);
};
const errorCode = (error: unknown) =>
    ((error as { error?: TApiError })?.error?.code ?? (error as TApiError | undefined)?.code) as string | undefined;
class MarketPilotApiError extends Error {
    code?: string;
    constructor(message: string, code?: string) {
        super(message);
        this.code = code;
    }
}
const wait = (milliseconds: number) => new Promise(resolve => setTimeout(resolve, milliseconds));

export default class MarketPilotEngine {
    private api: NonNullable<typeof api_base.api> | null = null;
    private account_id = '';
    private callbacks: TCallbacks | null = null;
    private feeds = new Map<string, TMarketPilotFeed>();
    private feed_names = new Map<string, string>();
    private feed_subscription_symbols = new Map<string, string>();
    private polled_symbols = new Set<string>();
    private pip_size_by_symbol = new Map<string, number>();
    private contract_subscription_ids = new Set<string>();
    private message_subscription: { unsubscribe: () => void } | null = null;
    private pending_contracts = new Map<number, TPendingContract>();
    private is_running = false;

    async start(options: TStartOptions, callbacks: TCallbacks): Promise<void> {
        if (this.is_running) throw new Error('MarketPilot is already running.');
        this.api = api_base.api;
        this.account_id = options.account_id;
        this.callbacks = callbacks;
        this.feeds.clear();
        this.feed_names.clear();
        this.feed_subscription_symbols.clear();
        this.polled_symbols.clear();
        this.pip_size_by_symbol.clear();
        this.contract_subscription_ids.clear();
        this.pending_contracts.clear();

        this.assertConnection();
        this.is_running = true;
        callbacks.onRunningChange(true);

        try {
            this.message_subscription = this.api?.onMessage().subscribe(({ data }) => this.onMessage(data)) ?? null;
            await this.subscribeFeeds();

            let net_profit = 0;
            let current_stake = options.stake;
            let is_recovery = false;
            let recovery_focus: string | null = null;
            const recovery_state = { alternate: false };

            while (this.is_running) {
                this.assertConnection();
                callbacks.onStatus('Scanning supported volatility markets for a setup...');

                await this.refreshPolledFeeds();
                let symbol = recovery_focus;
                while (this.is_running && !symbol) {
                    symbol = pickBestMarket(this.feeds, options.strategy);
                    if (!symbol) {
                        await wait(1000);
                        await this.refreshPolledFeeds();
                    }
                }
                if (!this.is_running || !symbol) break;

                if (is_recovery && !recovery_focus) {
                    recovery_focus = symbol;
                    callbacks.onStatus(`Recovery mode is focused on ${this.feed_names.get(symbol) ?? symbol}.`);
                }

                if (recovery_focus) await this.refreshPolledFeeds();
                const feed = this.feeds.get(symbol);
                if (!feed) throw new Error(`Market data for ${symbol} is no longer available.`);
                const contract = this.getContract(options.strategy, feed, is_recovery, recovery_state);

                const available_balance = options.balance + net_profit;
                if (current_stake > available_balance) {
                    throw new Error(`The next stake exceeds the available ${options.currency} balance.`);
                }

                // Never place a trade whose full stake could push the session loss beyond its stop-loss.
                const remaining_loss_budget = options.stop_loss + net_profit;
                if (current_stake > remaining_loss_budget) {
                    callbacks.onStatus(
                        `Stop-loss protection: next stake of ${current_stake.toFixed(2)} ${options.currency} would exceed the remaining loss limit of ${Math.max(0, remaining_loss_budget).toFixed(2)} ${options.currency}. No further trade was placed.`
                    );
                    this.is_running = false;
                    break;
                }

                callbacks.onStatus(`${contract.label} on ${this.feed_names.get(symbol) ?? symbol}: buying contract...`);
                const result = await this.placeTrade(symbol, contract, current_stake, options.currency);
                net_profit += result.profit;
                callbacks.onTrade(result.profit);

                if (result.profit > 0) {
                    is_recovery = false;
                    recovery_focus = null;
                    current_stake = options.stake;
                } else {
                    if (!is_recovery) recovery_focus = null;
                    is_recovery = true;
                    current_stake = Number((current_stake * options.multiplier).toFixed(2));
                }

                if (net_profit >= options.take_profit) {
                    callbacks.onStatus(`🎉 Congratulations 🥳 Take profit of ${net_profit.toFixed(2)} ${options.currency} hit.`);
                    this.is_running = false;
                } else if (net_profit <= -options.stop_loss) {
                    callbacks.onStatus(`⚠️ Stop loss of ${Math.abs(net_profit).toFixed(2)} ${options.currency} hit.`);
                    this.is_running = false;
                } else if (this.is_running) {
                    await wait(1200);
                }
            }
        } catch (error) {
            callbacks.onStatus(`MarketPilot stopped: ${errorMessage(error)}`);
            throw error;
        } finally {
            this.is_running = false;
            await this.cleanup();
            callbacks.onRunningChange(false);
        }
    }

    stop() {
        this.is_running = false;
    }

    private assertConnection() {
        if (!api_base.is_authorized || !this.api || !api_base.api) {
            throw new Error('Log in to Deriv to use MarketPilot.');
        }
        if (api_base.api !== this.api || (api_base.account_info as { loginid?: string }).loginid !== this.account_id) {
            throw new Error('The active Deriv account changed. Start MarketPilot again.');
        }
        if (this.api.connection.readyState !== WebSocket.OPEN) {
            throw new Error('The Deriv connection is not open.');
        }
    }

    private async request(payload: Record<string, unknown>): Promise<TApiResponse> {
        this.assertConnection();
        let response: TApiResponse | undefined;
        try {
            response = (await this.api?.send(payload)) as TApiResponse | undefined;
        } catch (error) {
            throw new MarketPilotApiError(errorMessage(error), errorCode(error));
        }
        if (!response) throw new Error('Deriv returned an empty response.');
        if (response.error) {
            throw new MarketPilotApiError(
                response.error.message || response.error.code || 'Deriv request failed.',
                response.error.code
            );
        }
        return response;
    }

    private async subscribeFeeds() {
        const active_symbols = api_base.active_symbols as Array<{ symbol?: string; underlying_symbol?: string; pip_size?: number; pip?: number }>;
        const active_symbol_codes = new Set(
            active_symbols.map(item => item.underlying_symbol || item.symbol).filter((symbol): symbol is string => !!symbol)
        );
        const available_markets = MARKETS.filter(market => active_symbol_codes.has(market.symbol));
        if (!available_markets.length) {
            throw new Error('No supported MarketPilot symbols are available for this Deriv account.');
        }

        const pip_sizes = api_base.pip_sizes as Record<string, number>;
        const loadMarket = async (market: (typeof MARKETS)[number]) => {
            const symbol_info = active_symbols.find(item => (item.underlying_symbol || item.symbol) === market.symbol);
            const raw_pip_size = Number(symbol_info?.pip_size ?? symbol_info?.pip);
            const raw_pip_exponent = Number(raw_pip_size.toExponential().split('e')[1]);
            const pip_size =
                pip_sizes[market.symbol] ??
                (Number.isFinite(raw_pip_exponent) && raw_pip_size > 0 ? Math.abs(raw_pip_exponent) : undefined);
            if (typeof pip_size !== 'number' || !Number.isInteger(pip_size) || pip_size < 0) {
                throw new Error(`Deriv has no pip-size metadata for ${market.symbol}.`);
            }
            const history_request = { ticks_history: market.symbol, count: 100, end: 'latest', style: 'ticks' };
            let response: TApiResponse;
            let is_polled = false;
            try {
                response = await this.request({ ...history_request, subscribe: 1 });
            } catch (error) {
                // The app (chart / Bot Builder) may already stream this market on the shared connection.
                // Deriv refuses a second subscription, so read it by polling instead of failing.
                if (errorCode(error) !== 'AlreadySubscribed') throw error;
                response = await this.request(history_request);
                is_polled = true;
            }
            const prices = response.history?.prices?.map(Number).filter(Number.isFinite) ?? [];
            const subscription_id = response.subscription?.id;
            if (subscription_id !== undefined) {
                this.feed_subscription_symbols.set(String(subscription_id), market.symbol);
            }
            if (prices.length < 50 || (!is_polled && subscription_id === undefined)) {
                throw new Error(`Deriv did not return usable live history for ${market.symbol}.`);
            }
            if (is_polled) this.polled_symbols.add(market.symbol);
            this.pip_size_by_symbol.set(market.symbol, pip_size);
            this.feeds.set(market.symbol, { digits: getDigitsFromPrices(prices, pip_size), prices });
            this.feed_names.set(market.symbol, market.name);
        };

        const results: PromiseSettledResult<void>[] = [];
        for (let i = 0; i < available_markets.length; i += 4) {
            // small batches stay under Deriv's request rate limit
            results.push(...(await Promise.allSettled(available_markets.slice(i, i + 4).map(loadMarket))));
            if (i + 4 < available_markets.length) await wait(250);
        }

        const failures = results.flatMap((result, index) =>
            result.status === 'rejected'
                ? [`${available_markets[index].symbol}: ${errorMessage(result.reason)}`]
                : []
        );
        this.callbacks?.onFeedsReady(this.feeds.size, available_markets.length, failures);
        if (!this.feeds.size) {
            throw new Error(failures[0] || 'Deriv did not provide any supported live market feeds.');
        }
    }

    private async refreshPolledFeeds() {
        for (const symbol of this.polled_symbols) {
            const pip_size = this.pip_size_by_symbol.get(symbol);
            if (pip_size === undefined) continue;
            try {
                const response = await this.request({
                    ticks_history: symbol,
                    count: 100,
                    end: 'latest',
                    style: 'ticks',
                });
                const prices = response.history?.prices?.map(Number).filter(Number.isFinite) ?? [];
                if (prices.length >= 50) {
                    this.feeds.set(symbol, { digits: getDigitsFromPrices(prices, pip_size), prices });
                }
            } catch {
                /* keep the previous data; the next scan retries */
            }
        }
    }

    private onMessage(data: unknown) {
        if (!data || typeof data !== 'object') return;
        const message = data as TApiMessage;

        if (message.msg_type === 'tick' && message.tick) {
            const subscription_id = message.subscription?.id;
            const symbol =
                subscription_id === undefined ? undefined : this.feed_subscription_symbols.get(String(subscription_id));
            const quote = Number(message.tick.quote);
            if (!symbol || !Number.isFinite(quote)) return;

            const feed = this.feeds.get(symbol);
            const pip_size = (api_base.pip_sizes as Record<string, number>)[symbol];
            if (!feed || typeof pip_size !== 'number' || !Number.isInteger(pip_size) || pip_size < 0) return;
            feed.prices.push(quote);
            feed.digits.push(getDigitsFromPrices([quote], pip_size)[0]);
            if (feed.prices.length > 100) feed.prices.shift();
            if (feed.digits.length > 100) feed.digits.shift();
            return;
        }

        if (message.msg_type === 'proposal_open_contract' && message.proposal_open_contract) {
            this.onContractUpdate(message.proposal_open_contract);
        }
    }

    private getContract(
        strategy: TMarketPilotStrategy,
        feed: TMarketPilotFeed,
        is_recovery: boolean,
        recovery_state: { alternate: boolean }
    ): TMarketPilotContract {
        if (!is_recovery) return strategy.initial;
        return strategy.recovery({ digits: feed.digits, prices: feed.prices }, recovery_state);
    }

    private async placeTrade(
        symbol: string,
        contract: TMarketPilotContract,
        stake: number,
        currency: string
    ): Promise<{ profit: number }> {
        const proposal_request: Record<string, unknown> = {
            proposal: 1,
            amount: Number(stake.toFixed(2)),
            basis: 'stake',
            contract_type: contract.type,
            currency,
            duration: contract.duration ?? 1,
            duration_unit: 't',
            underlying_symbol: symbol, // Deriv's current API field; matches the app's trade engine
        };
        if (contract.barrier !== undefined) proposal_request.barrier = String(contract.barrier);

        const proposal = (await this.request(proposal_request)).proposal;
        const price = Number(proposal?.ask_price);
        if (!proposal?.id || !Number.isFinite(price) || price <= 0) {
            throw new Error('Deriv did not return a valid contract proposal.');
        }

        if (!this.is_running) throw new Error('MarketPilot was stopped before the contract purchase.');

        const buy = (await this.request({ buy: proposal.id, price })).buy;
        if (
            !buy ||
            typeof buy.contract_id !== 'number' ||
            typeof buy.transaction_id !== 'number' ||
            buy.contract_id <= 0 ||
            buy.transaction_id <= 0
        ) {
            throw new Error('Deriv did not confirm the contract purchase.');
        }
        const contract_id = buy.contract_id;

        return new Promise<{ profit: number }>((resolve, reject) => {
            const timeout = setTimeout(() => {
                const pending = this.pending_contracts.get(contract_id);
                if (pending) this.finishContract(contract_id, pending, new Error('Contract settlement timed out.'));
            }, 120000);
            const pending: TPendingContract = {
                transaction_id: buy.transaction_id,
                resolve,
                reject,
                timeout,
                is_complete: false,
            };
            this.pending_contracts.set(contract_id, pending);

            this.request({
                proposal_open_contract: 1,
                contract_id,
                subscribe: 1,
            })
                .then(response => {
                    const current = this.pending_contracts.get(contract_id);
                    const subscription_id = response.subscription?.id;
                    if (!current) {
                        if (subscription_id !== undefined) void this.forgetSubscription(String(subscription_id));
                        return;
                    }
                    if (subscription_id !== undefined) {
                        current.subscription_id = String(subscription_id);
                        this.contract_subscription_ids.add(current.subscription_id);
                    }
                    if (response.proposal_open_contract) this.onContractUpdate(response.proposal_open_contract);
                    if (subscription_id === undefined) {
                        const still_pending = this.pending_contracts.get(contract_id);
                        if (still_pending) {
                            this.finishContract(
                                contract_id,
                                still_pending,
                                new Error('Deriv did not start a contract update subscription.')
                            );
                        }
                    }
                })
                .catch(error => {
                    const current = this.pending_contracts.get(contract_id);
                    if (current) this.finishContract(contract_id, current, new Error(errorMessage(error)));
                });
        });
    }

    private onContractUpdate(contract: TContractInfo) {
        const pending = this.pending_contracts.get(Number(contract.contract_id));
        if (!pending || pending.is_complete) return;

        const transaction = {
            ...contract,
            transaction_ids: {
                ...contract.transaction_ids,
                buy: pending.transaction_id,
            },
        } as TContractInfo;
        try {
            this.callbacks?.onContract(transaction);
        } catch (error) {
            this.callbacks?.onStatus(`Could not add the contract to the transaction drawer: ${errorMessage(error)}`);
            this.finishContract(
                Number(contract.contract_id),
                pending,
                new Error('The contract could not be added to the transaction drawer.')
            );
            return;
        }

        if (contract.is_sold || contract.is_expired) {
            this.finishContract(Number(contract.contract_id), pending, undefined, { profit: Number(contract.profit) || 0 });
        }
    }

    private finishContract(
        contract_id: number,
        pending: TPendingContract,
        error?: Error,
        result?: { profit: number }
    ) {
        if (pending.is_complete) return;
        pending.is_complete = true;
        clearTimeout(pending.timeout);
        this.pending_contracts.delete(contract_id);
        if (pending.subscription_id) {
            this.contract_subscription_ids.delete(pending.subscription_id);
            void this.forgetSubscription(pending.subscription_id);
        }
        if (error) pending.reject(error);
        else if (result) pending.resolve(result);
    }

    private async forgetSubscription(subscription_id: string) {
        try {
            await this.request({ forget: subscription_id });
        } catch (error) {
            this.callbacks?.onStatus(`Could not unsubscribe Deriv feed: ${errorMessage(error)}`);
        }
    }

    private async cleanup() {
        this.message_subscription?.unsubscribe();
        this.message_subscription = null;

        const subscription_ids = [
            ...this.feed_subscription_symbols.keys(),
            ...this.contract_subscription_ids,
        ];
        this.pending_contracts.forEach((pending, contract_id) => {
            pending.subscription_id = undefined;
            this.finishContract(contract_id, pending, new Error('MarketPilot stopped before contract settlement.'));
        });
        this.feed_subscription_symbols.clear();
        this.polled_symbols.clear();
        this.contract_subscription_ids.clear();

        await Promise.allSettled(subscription_ids.map(subscription_id => this.forgetSubscription(subscription_id)));

        this.feeds.clear();
        this.feed_names.clear();
    }
}