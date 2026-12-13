import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import clsx from 'clsx';
import { observer } from 'mobx-react-lite';
import { run_panel as run_panel_tabs } from '@/constants/run-panel';
import { api_base } from '@/external/bot-skeleton';
import { CONNECTION_STATUS } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';
import { useApiBase } from '@/hooks/useApiBase';
import { useStore } from '@/hooks/useStore';
import { isDemoAccount } from '@/utils/account-helpers';
import { localize } from '@deriv-com/translations';
import { useDevice } from '@deriv-com/ui';
import {
    DIGIT_WINDOW,
    errorMessage,
    getDigit,
    LEVELS,
    MARKETS,
    MAX_DURATION,
    MIN_STAKE,
    RESULT_OVERLAY_MS,
    SPARK_POINTS,
    STRATEGY_MAP,
} from './manual-digit-trader-data';
import type { TLevel } from './manual-digit-trader-data';
import './manual-digit-trader.scss';

type TQuote = { ask: number; id: string; payout: number };
type TSide = 'over' | 'under';
type TTrade = {
    barrier: number;
    contract_id?: number;
    duration: number;
    entry_seen: boolean;
    side: TSide;
    stake: number;
    sub_id?: string;
    ticks_done: number;
};
type TResult = { digit: number; price: string; tc: number; ticks: number; until: number; won: boolean };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAny = any;

const CIRCUMFERENCE = 2 * Math.PI * 29;
const RING_COLORS = {
    least: '#e5384f',
    most: '#1fb5a5',
    second_least: '#f0583a',
    second_most: 'rgba(31, 181, 165, 0.42)',
};

/** Always talks to the same authorised Deriv socket (api_base.api) the other tabs use. */
const request = async (payload: Record<string, unknown>): Promise<TAny> => {
    const api = api_base.api as TAny;
    if (!api) throw new Error('Connecting to Deriv...');
    const response = await api.send(payload);
    if (!response) throw new Error('Deriv returned an empty response.');
    if (response.error) throw new Error(response.error.message || response.error.code || 'Deriv request failed.');
    return response;
};

const ManualDigitTrader = observer(() => {
    const { client, transactions, run_panel } = useStore();
    const { activeLoginid, authData, connectionStatus, isAuthorized } = useApiBase();
    const { isDesktop } = useDevice();

    const [symbol, setSymbol] = useState(MARKETS[0].symbol);
    const [level, setLevel] = useState<TLevel>('Beginner');
    const [option, setOption] = useState(0);
    const [stake, setStake] = useState('1');
    const [duration, setDuration] = useState('1');
    const [menu_open, setMenuOpen] = useState(false);
    const [quote_nonce, setQuoteNonce] = useState(0);
    const [, render] = useReducer((n: number) => n + 1, 0);

    // Mutable state that changes on every tick lives in a ref and triggers one re-render per update.
    const S = useRef({
        decimals: 2,
        digits: [] as number[],
        last_epoch: 0,
        message: { kind: 'info', text: '' },
        prev_price: 0,
        prices: [] as number[],
        quotes: null as null | { over: TQuote; under: TQuote },
        result: null as null | TResult,
        scan: false,
        seq: 0,
        tc: 0,
        trade: null as null | TTrade,
        tx_tab_set: false,
        warned_real: false,
    }).current;

    const currency = authData?.currency || client.currency || 'USD';
    const pair = LEVELS[level][Math.min(option, LEVELS[level].length - 1)];
    const account_id = activeLoginid || authData?.loginid || '';
    const is_demo = authData?.is_virtual === 1 || isDemoAccount(account_id);
    const market = MARKETS.find(m => m.symbol === symbol) ?? MARKETS[0];

    // Latest inputs for callbacks that outlive a render (socket handlers, scan loop).
    const live = useRef({ account_id, currency, duration, is_demo, isAuthorized, level, pair, stake, symbol });
    live.current = { account_id, currency, duration, is_demo, isAuthorized, level, pair, stake, symbol };
    const buy_ref = useRef<(side: TSide) => void>(() => {});
    const ring_refs = useRef<(HTMLDivElement | null)[]>([]);
    const ring_wrap = useRef<HTMLDivElement>(null);
    const dot = useRef<HTMLSpanElement>(null);
    const quote_inputs = useRef('');

    const duration_n = Number(duration);
    const duration_valid = Number.isInteger(duration_n) && duration_n >= 1 && duration_n <= MAX_DURATION;
    const stake_valid = Number(stake) >= MIN_STAKE;

    const idleMessage = () =>
        `${localize('Click Over')} ${pair[0]} ${localize('or Under')} ${pair[1]} ${localize('to buy a')} ${duration_valid ? duration_n : 1}-${localize('tick contract. Payout is the total return on a winning trade.')}`;

    const setMessage = (text: string, kind: 'error' | 'info' | 'loss' | 'win' = 'info') => {
        S.message = { kind, text };
        render();
    };

    // ----- Contract updates: every update is pushed to the Transactions drawer -----
    const onContract = (poc: TAny) => {
        const trade = S.trade;
        if (!trade || poc.contract_id !== trade.contract_id) return;
        transactions.pushTransaction(poc);
        const ended = Boolean(poc.is_sold || poc.is_expired || ['lost', 'won'].includes(poc.status));
        if (!ended) return;

        const won = poc.status === 'won' || Number(poc.profit) > 0;
        const exit = String(poc.exit_tick_display_value ?? poc.exit_tick ?? '');
        const digit = Number(exit.slice(-1));
        const profit = Number(poc.profit) || 0;
        S.result = {
            digit: Number.isNaN(digit) ? (S.digits[S.digits.length - 1] ?? 0) : digit,
            price: exit,
            tc: S.tc,
            ticks: trade.duration,
            until: Date.now() + RESULT_OVERLAY_MS,
            won,
        };
        if (trade.sub_id) request({ forget: trade.sub_id }).catch(() => {});
        S.trade = null;
        setMessage(
            won
                ? `${localize('Trade won')} · ${localize('Profit')} ${profit.toFixed(2)} ${live.current.currency}`
                : `${localize('Trade lost')} · ${localize('Loss')} ${Math.abs(profit).toFixed(2)} ${live.current.currency}`,
            won ? 'win' : 'loss'
        );
        setTimeout(render, RESULT_OVERLAY_MS + 50);
        setQuoteNonce(n => n + 1);
    };

    // ----- Ticks -----
    const onTick = (tick: TAny) => {
        if (tick.epoch <= S.last_epoch) return;
        S.last_epoch = tick.epoch;
        if (typeof tick.pip_size === 'number') S.decimals = tick.pip_size;
        const price = Number(tick.quote);
        S.prev_price = S.prices[S.prices.length - 1] ?? price;
        S.prices = [...S.prices, price].slice(-SPARK_POINTS);
        S.digits = [...S.digits, getDigit(price, S.decimals)].slice(-DIGIT_WINDOW);
        S.tc += 1;

        const trade = S.trade;
        if (trade && trade.contract_id !== undefined) {
            // The first tick after purchase is the entry tick (Tick 0); the result comes on the next tick(s).
            if (!trade.entry_seen) trade.entry_seen = true;
            else trade.ticks_done = Math.min(trade.ticks_done + 1, trade.duration);
        }

        if (S.scan && !S.trade) {
            const [over, under] = live.current.pair;
            const last = S.digits.slice(-over);
            if (last.length === over) {
                if (last.every(d => d <= over)) buy_ref.current('over');
                else if (last.every(d => d >= under)) buy_ref.current('under');
            }
        }
        render();
    };

    useEffect(() => {
        const api = api_base.api as TAny;
        if (!api || connectionStatus !== CONNECTION_STATUS.OPENED) return;
        let active = true;
        let sub_id = '';
        S.digits = [];
        S.prices = [];
        S.last_epoch = 0;
        render();

        const subscription = api.onMessage().subscribe(({ data }: TAny) => {
            if (!active || !data) return;
            if (data.msg_type === 'tick' && data.tick?.symbol === symbol) onTick(data.tick);
            else if (data.msg_type === 'proposal_open_contract' && data.proposal_open_contract) {
                onContract(data.proposal_open_contract);
            }
        });

        (async () => {
            try {
                const res = await request({
                    count: DIGIT_WINDOW,
                    end: 'latest',
                    style: 'ticks',
                    subscribe: 1,
                    ticks_history: symbol,
                });
                if (!active) {
                    if (res.subscription?.id) request({ forget: res.subscription.id }).catch(() => {});
                    return;
                }
                sub_id = res.subscription?.id ?? '';
                S.decimals = typeof res.pip_size === 'number' ? res.pip_size : S.decimals;
                const prices: number[] = (res.history?.prices ?? []).map(Number);
                const times: number[] = res.history?.times ?? [];
                S.digits = prices.map(p => getDigit(p, S.decimals)).slice(-DIGIT_WINDOW);
                S.prices = prices.slice(-SPARK_POINTS);
                S.prev_price = prices[prices.length - 2] ?? prices[prices.length - 1] ?? 0;
                S.last_epoch = Math.max(S.last_epoch, Number(times[times.length - 1]) || 0);
                render();
            } catch (error) {
                if (active) setMessage(errorMessage(error), 'error');
            }
        })();

        return () => {
            active = false;
            subscription.unsubscribe();
            if (sub_id) request({ forget: sub_id }).catch(() => {});
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [symbol, connectionStatus]);

    // ----- Payout quotes (shown on the buttons; a fresh proposal is requested again at purchase) -----
    const propose = async (contract_type: string, barrier: number): Promise<TQuote> => {
        const res = await request({
            amount: Number(stake),
            barrier: String(barrier),
            basis: 'stake',
            contract_type,
            currency,
            duration: duration_n,
            duration_unit: 't',
            proposal: 1,
            underlying_symbol: symbol,
        });
        return { ask: Number(res.proposal.ask_price), id: res.proposal.id, payout: Number(res.proposal.payout) };
    };

    useEffect(() => {
        S.quotes = null;
        if (!api_base.api || connectionStatus !== CONNECTION_STATUS.OPENED) return;
        if (!stake_valid || !duration_valid) {
            render();
            return;
        }
        const seq = ++S.seq;
        // Only reset the message when an input changed (not when refreshing quotes after a settled trade).
        const inputs_key = `${symbol}|${level}|${option}|${stake}|${duration}|${currency}|${connectionStatus}`;
        const inputs_changed = quote_inputs.current !== inputs_key;
        quote_inputs.current = inputs_key;
        if (inputs_changed && !S.trade) setMessage(localize('Payout unavailable.'));
        const timer = setTimeout(async () => {
            try {
                const [over, under] = await Promise.all([
                    propose('DIGITOVER', pair[0]),
                    propose('DIGITUNDER', pair[1]),
                ]);
                if (seq !== S.seq) return;
                S.quotes = { over, under };
                if (inputs_changed && !S.trade) setMessage(S.scan ? scanMessage() : idleMessage());
                else render();
            } catch (error) {
                if (seq !== S.seq) return;
                S.quotes = null;
                setMessage(errorMessage(error), 'error');
            }
        }, 400);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [symbol, level, option, stake, duration, currency, connectionStatus, quote_nonce]);

    const scanMessage = () =>
        `${localize('Scanning')} · Over ${pair[0]}: ${localize('last')} ${pair[0]} ${localize('digit(s) all ≤')} ${pair[0]} · Under ${pair[1]}: ${localize('all ≥')} ${pair[1]}`;

    // ----- Buying -----
    const buy = async (side: TSide) => {
        const cur = live.current;
        if (S.trade) return;
        if (!cur.isAuthorized || !cur.account_id) {
            S.scan = false;
            setMessage(localize('Log in to your Deriv account to place trades.'), 'error');
            return;
        }
        const stake_n = Number(cur.stake);
        const dur = Number(cur.duration);
        if (!(stake_n >= MIN_STAKE) || !Number.isInteger(dur) || dur < 1 || dur > MAX_DURATION) {
            S.scan = false;
            setMessage(localize('Enter a valid stake and a duration of 1 to 10 ticks.'), 'error');
            return;
        }
        if (!cur.is_demo && !S.warned_real) {
            if (
                !window.confirm(
                    'This is a REAL Deriv account. Manual Digit Trader will place real trades and you can lose money. Continue?'
                )
            ) {
                S.scan = false;
                setMessage(localize('Real-account trading was cancelled.'), 'info');
                return;
            }
            S.warned_real = true;
        }

        const barrier = side === 'over' ? cur.pair[0] : cur.pair[1];
        const type = side === 'over' ? 'DIGITOVER' : 'DIGITUNDER';
        const trade: TTrade = { barrier, duration: dur, entry_seen: false, side, stake: stake_n, ticks_done: 0 };
        S.trade = trade;
        S.result = null;
        setMessage(localize('Placing trade...'));
        try {
            const proposal = await request({
                amount: stake_n,
                barrier: String(barrier),
                basis: 'stake',
                contract_type: type,
                currency: cur.currency,
                duration: dur,
                duration_unit: 't',
                proposal: 1,
                underlying_symbol: cur.symbol,
            });
            const bought = await request({ buy: proposal.proposal.id, price: Number(proposal.proposal.ask_price) });
            trade.contract_id = bought.buy.contract_id;
            setMessage(`${side === 'over' ? 'OVER' : 'UNDER'} ${barrier} ${localize('purchased')} · ${localize('Contract')} ${trade.contract_id}`);

            // Show the manual trade in the Transactions drawer (first time, jump to its Transactions tab).
            if (!S.tx_tab_set) {
                run_panel.setActiveTabIndex(run_panel_tabs.TRANSACTIONS);
                S.tx_tab_set = true;
            }
            if (isDesktop) run_panel.toggleDrawer(true);

            const sub = await request({ contract_id: trade.contract_id, proposal_open_contract: 1, subscribe: 1 });
            trade.sub_id = sub.subscription?.id;
            if (sub.proposal_open_contract) onContract(sub.proposal_open_contract);
        } catch (error) {
            if (S.trade === trade && trade.contract_id === undefined) S.trade = null;
            S.scan = false;
            setMessage(errorMessage(error), 'error');
        }
    };
    buy_ref.current = buy;

    // A trade left open when the tab unmounts keeps updating the Transactions drawer until it settles.
    useEffect(
        () => () => {
            S.scan = false;
            const trade = S.trade;
            const api = api_base.api as TAny;
            if (!trade?.contract_id || !api) return;
            const orphan = api.onMessage().subscribe(({ data }: TAny) => {
                const poc = data?.msg_type === 'proposal_open_contract' && data.proposal_open_contract;
                if (!poc || poc.contract_id !== trade.contract_id) return;
                transactions.pushTransaction(poc);
                if (poc.is_sold || poc.is_expired) {
                    orphan.unsubscribe();
                    if (trade.sub_id) request({ forget: trade.sub_id }).catch(() => {});
                }
            });
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        []
    );

    useEffect(() => {
        if (!isAuthorized && !S.trade) setMessage(localize('Log in to Deriv to trade. Live prices stay visible meanwhile.'));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAuthorized]);

    const toggleScan = () => {
        if (S.scan) {
            S.scan = false;
            setMessage(idleMessage());
            return;
        }
        if (!isAuthorized) {
            setMessage(localize('Log in to your Deriv account to place trades.'), 'error');
            return;
        }
        S.scan = true;
        setMessage(scanMessage());
    };

    // ----- Derived view data -----
    const digits = S.digits;
    const counts = Array.from({ length: 10 }, () => 0);
    digits.forEach(d => (counts[d] += 1));
    const ranking = counts.map((_, i) => i).sort((a, b) => counts[b] - counts[a] || a - b);
    const ring_color: Record<number, string> = {
        [ranking[0]]: RING_COLORS.most,
        [ranking[1]]: RING_COLORS.second_most,
        [ranking[8]]: RING_COLORS.second_least,
        [ranking[9]]: RING_COLORS.least,
    };
    const cursor = digits.length ? digits[digits.length - 1] : -1;
    const price = S.prices[S.prices.length - 1];
    const prev_price = S.prev_price || price;
    const change = price !== undefined ? price - prev_price : 0;
    const trend_up = S.prices.length > 1 ? S.prices[S.prices.length - 1] >= S.prices[0] : true;
    const result = S.result && Date.now() < S.result.until ? S.result : null;
    const result_on_cursor = Boolean(result && result.tc === S.tc);
    const quotes_ready = Boolean(S.quotes);
    const busy = Boolean(S.trade);

    const spark = (() => {
        if (S.prices.length < 2) return { area: '', line: '' };
        const min = Math.min(...S.prices);
        const max = Math.max(...S.prices);
        const pts = S.prices.map((p, i) => `${((i / (S.prices.length - 1)) * 120).toFixed(1)},${(40 - ((p - min) / (max - min || 1)) * 36).toFixed(1)}`);
        return { area: `${pts.join(' ')} 120,44 0,44`, line: pts.join(' ') };
    })();

    useLayoutEffect(() => {
        const ring = ring_refs.current[cursor];
        const wrap = ring_wrap.current;
        if (!ring || !wrap || !dot.current) return;
        const r = ring.getBoundingClientRect();
        const w = wrap.getBoundingClientRect();
        dot.current.style.transform = `translate(${r.left - w.left + r.width * 0.86 - 7}px, ${r.top - w.top + r.height * 0.86 - 7}px)`;
    });

    const payout_text = (q?: TQuote) => (quotes_ready && q ? `${q.payout.toFixed(2)} ${currency}` : localize('Loading...'));
    const trade_strip = S.trade
        ? { price: price?.toFixed(S.decimals) ?? '', text: `Tick ${S.trade.ticks_done}` }
        : null;

    return (
        <div className='manual-digit-trader'>
            <div className='mdt__market-row'>
                <div className='mdt__market'>
                    <button
                        className='mdt__card mdt__market-button'
                        disabled={busy}
                        onClick={() => setMenuOpen(open => !open)}
                        type='button'
                    >
                        <span className='mdt__market-icon'>
                            <svg fill='none' height='30' stroke='#1fb5a5' strokeLinecap='round' strokeWidth='2.4' viewBox='0 0 34 34' width='30'>
                                <path d='M9 4v5M9 21v6M24 8v4M24 26v4' />
                                <rect height='12' rx='1.5' width='8' x='5' y='9' />
                                <rect height='14' rx='1.5' width='8' x='20' y='12' />
                            </svg>
                            <i>{market.short}</i>
                        </span>
                        <span className='mdt__market-text'>
                            <b>{market.name}</b>
                            <span className='mdt__price'>
                                {price !== undefined ? price.toFixed(S.decimals) : '—'}{' '}
                                {price !== undefined && (
                                    <>
                                        {change >= 0 ? '+' : ''}
                                        {change.toFixed(S.decimals)} ({prev_price ? ((change / prev_price) * 100).toFixed(2) : '0.00'}%){' '}
                                        <em className={change >= 0 ? 'is-up' : 'is-down'}>{change >= 0 ? '▲' : '▼'}</em>
                                    </>
                                )}
                            </span>
                        </span>
                        <svg className={clsx('mdt__chevron', { 'is-open': menu_open })} viewBox='0 0 24 24'>
                            <path d='M6 9l6 6 6-6' />
                        </svg>
                    </button>
                    {menu_open && (
                        <div className='mdt__menu' role='listbox'>
                            {MARKETS.map(m => (
                                <button
                                    className={clsx('mdt__menu-item', { 'is-active': m.symbol === symbol })}
                                    key={m.symbol}
                                    onClick={() => {
                                        S.scan = false;
                                        setSymbol(m.symbol);
                                        setMenuOpen(false);
                                    }}
                                    role='option'
                                    type='button'
                                >
                                    {m.name}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
                <svg className='mdt__spark' viewBox='0 0 120 44'>
                    <polygon fill={trend_up ? '#1fb5a5' : '#e5384f'} fillOpacity='0.14' points={spark.area} />
                    <polyline fill='none' points={spark.line} stroke={trend_up ? '#1fb5a5' : '#e5384f'} strokeLinejoin='round' strokeWidth='2' />
                </svg>
            </div>

            <div className='mdt__levels'>
                {(Object.keys(LEVELS) as TLevel[]).map(l => (
                    <button
                        className={clsx({ 'is-active': l === level })}
                        disabled={busy}
                        key={l}
                        onClick={() => {
                            setLevel(l);
                            setOption(0);
                        }}
                        type='button'
                    >
                        {localize(l)}
                    </button>
                ))}
            </div>

            <div className='mdt__grid'>
                <div className='mdt__col'>
                    <section className='mdt__card'>
                        <h3>
                            {localize('Digit Probability Analysis')} <small>● {localize('Live Analysis')}</small>
                        </h3>
                        {(trade_strip || result) && (
                            <div className='mdt__strip'>
                                {!trade_strip && result && (
                                    <span className={clsx('mdt__badge', result.won ? 'is-win' : 'is-loss')}>
                                        {result.won ? 'WIN' : 'LOSS'}
                                    </span>
                                )}
                                {trade_strip ? (
                                    <>
                                        {trade_strip.text} - <b>{trade_strip.price}</b>
                                        <span className='mdt__bubble is-outline'>{cursor >= 0 ? cursor : ''}</span>
                                    </>
                                ) : (
                                    result && (
                                        <>
                                            Tick {result.ticks} - <b>{result.price}</b>
                                            <span className={clsx('mdt__bubble', result.won ? 'is-win' : 'is-loss')}>{result.digit}</span>
                                        </>
                                    )
                                )}
                            </div>
                        )}
                        <div className='mdt__rings-wrap' ref={ring_wrap}>
                            <div className='mdt__rings'>
                                {counts.map((n, i) => {
                                    const pct = digits.length ? (n / digits.length) * 100 : 0;
                                    const color = ring_color[i];
                                    const is_cursor = i === cursor;
                                    return (
                                        <div
                                            className={clsx('mdt__ring', {
                                                'is-cursor': is_cursor && !result_on_cursor,
                                                'is-loss': is_cursor && result_on_cursor && !result?.won,
                                                'is-win': is_cursor && result_on_cursor && result?.won,
                                            })}
                                            key={i}
                                            ref={el => {
                                                ring_refs.current[i] = el;
                                            }}
                                        >
                                            <svg viewBox='0 0 70 70'>
                                                <circle cx='35' cy='35' fill='none' r='29' stroke='var(--mdt-track)' strokeWidth='5' />
                                                {color && (
                                                    <circle
                                                        cx='35'
                                                        cy='35'
                                                        fill='none'
                                                        r='29'
                                                        stroke={color}
                                                        strokeDasharray={`${((pct / 100) * CIRCUMFERENCE * 2.2).toFixed(1)} ${CIRCUMFERENCE}`}
                                                        strokeLinecap='round'
                                                        strokeWidth='5'
                                                    />
                                                )}
                                            </svg>
                                            <span>
                                                {i}
                                                <i>{pct.toFixed(1)}%</i>
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                            <span
                                className={clsx('mdt__dot', {
                                    'is-loss': result_on_cursor && !result?.won,
                                    'is-win': result_on_cursor && result?.won,
                                })}
                                ref={dot}
                            />
                        </div>
                    </section>

                    <section className='mdt__card'>
                        <h3>
                            {localize('Last 10 Digit Pattern')} <small>{localize('Most recent on right')}</small>
                        </h3>
                        <div className='mdt__pattern'>
                            {digits.slice(-10).map((d, i, arr) => (
                                <div
                                    className={clsx(d % 2 === 0 ? 'is-even' : 'is-odd', { 'is-latest': i === arr.length - 1 })}
                                    key={`${i}-${d}`}
                                >
                                    {d}
                                </div>
                            ))}
                        </div>
                    </section>
                </div>

                <div className='mdt__col'>
                    <section className='mdt__card'>
                        <h3>
                            {localize('Option Selection')} <small>({localize(level)})</small>
                        </h3>
                        <div className='mdt__options'>
                            {LEVELS[level].map((p, i) => (
                                <button
                                    className={clsx({ 'is-active': i === option })}
                                    disabled={busy}
                                    key={p.join('-')}
                                    onClick={() => setOption(i)}
                                    type='button'
                                >
                                    <i />
                                    Over {p[0]} / Under {p[1]}
                                </button>
                            ))}
                        </div>
                    </section>

                    <section className='mdt__card'>
                        <h3>
                            {localize('Trade Settings')} <small>{localize('Configure your trade')}</small>
                        </h3>
                        <div className='mdt__settings'>
                            <label>
                                <span>{localize('Stake')} ({currency})</span>
                                <input
                                    inputMode='decimal'
                                    min={MIN_STAKE}
                                    onChange={e => setStake(e.target.value)}
                                    step='0.5'
                                    type='number'
                                    value={stake}
                                />
                            </label>
                            <label>
                                <span>{localize('Ticks (Duration)')}</span>
                                <input
                                    inputMode='numeric'
                                    max={MAX_DURATION}
                                    min={1}
                                    onChange={e => setDuration(e.target.value)}
                                    step='1'
                                    type='number'
                                    value={duration}
                                />
                            </label>
                            <label>
                                <span>{localize('Selected Type')}</span>
                                <select disabled value='manual'>
                                    <option value='manual'>{localize('Manual')}</option>
                                </select>
                            </label>
                        </div>
                        <div className={clsx('mdt__message', `is-${S.message.kind}`)}>{S.message.text || idleMessage()}</div>
                        <div className='mdt__actions'>
                            <button
                                className='is-over'
                                disabled={!quotes_ready || busy}
                                onClick={() => buy('over')}
                                type='button'
                            >
                                <b>Over {pair[0]}</b>
                                <span>
                                    {localize('Payout')} <em>{payout_text(S.quotes?.over)}</em>
                                </span>
                            </button>
                            <button className={clsx('is-scan', { 'is-running': S.scan })} onClick={toggleScan} type='button'>
                                {S.scan ? (
                                    <>
                                        {localize('Stop')}
                                        <br />
                                        {localize('Scan')}
                                    </>
                                ) : (
                                    <>
                                        {localize('Scan')}
                                        <br />&amp;
                                        <br />
                                        {localize('Trade')}
                                        <small>
                                            {duration_valid ? duration_n : 1} {localize('tick')}
                                        </small>
                                    </>
                                )}
                            </button>
                            <button
                                className='is-under'
                                disabled={!quotes_ready || busy}
                                onClick={() => buy('under')}
                                type='button'
                            >
                                <b>Under {pair[1]}</b>
                                <span>
                                    {localize('Payout')} <em>{payout_text(S.quotes?.under)}</em>
                                </span>
                            </button>
                        </div>
                    </section>

                    <section className='mdt__card'>
                        <h3>
                            {localize('Strategy Map by Skill Level')} <small>{localize('Quick reference')}</small>
                        </h3>
                        <div className='mdt__map'>
                            {STRATEGY_MAP.map(({ level: name, pairs }) => (
                                <div className={`is-${name.toLowerCase()}`} key={name}>
                                    <b>{localize(name)}</b>
                                    {pairs.map(p => (
                                        <p key={p.join('-')}>
                                            Over {p[0]} / Under {p[1]}
                                        </p>
                                    ))}
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
});

export default ManualDigitTrader;
