// @ts-nocheck — vendored bot code with known upstream type gaps; see AGENTS.md
import React from 'react';
import clsx from 'clsx';
import { observer } from 'mobx-react-lite';
import { contract_stages } from '@/constants/contract-stage';
import { run_panel as run_panel_tabs } from '@/constants/run-panel';
import { api_base } from '@/external/bot-skeleton';
import { CONNECTION_STATUS } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';
import { useApiBase } from '@/hooks/useApiBase';
import { useStore } from '@/hooks/useStore';
import { isDemoAccount } from '@/utils/account-helpers';
import { localize } from '@deriv-com/translations';
import { errorMessage, getDigit, MARKETS, MAX_DURATION, MIN_STAKE } from '../manual-digit-trader/manual-digit-trader-data';
import { botSettings, launchBot, type TBotPlan } from './bulk-bot';
import BulkSignals from './bulk-signals';
import './bulk-trader.scss';

// Hard cap so one tap can never open an unreasonable number of contracts.
const MAX_TRADES = 10;
const WINDOWS = [100, 500, 1000, 2000];
const MAX_WINDOW = Math.max(...WINDOWS);
const CIRCUMFERENCE = 2 * Math.PI * 21;

// Each type has two opposite sides; `barrier` types take a last-digit prediction.
const TYPES = {
    over_under: {
        a: { code: 'DIGITOVER', label: 'Over' },
        b: { code: 'DIGITUNDER', label: 'Under' },
        barrier: true,
        name: 'Over/Under',
    },
    even_odd: {
        a: { code: 'DIGITEVEN', label: 'Even' },
        b: { code: 'DIGITODD', label: 'Odd' },
        barrier: false,
        name: 'Even/Odd',
    },
    matches_differs: {
        a: { code: 'DIGITMATCH', label: 'Matches' },
        b: { code: 'DIGITDIFF', label: 'Differs' },
        barrier: true,
        name: 'Matches/Differs',
    },
    rise_fall: {
        a: { code: 'CALL', label: 'Rise' },
        b: { code: 'PUT', label: 'Fall' },
        barrier: false,
        name: 'Rise/Fall',
    },
};

const request = async payload => {
    const api = api_base.api;
    if (!api) throw new Error('Connecting to Deriv...');
    const response = await api.send(payload);
    if (!response) throw new Error('Deriv returned an empty response.');
    if (response.error) throw new Error(response.error.message || response.error.code || 'Deriv request failed.');
    return response;
};

const pct = (n, total) => (total ? (n / total) * 100 : 0);

const BulkTrader = observer(() => {
    const { blockly_store, client, dashboard, load_modal, summary_card, transactions, run_panel } = useStore();
    const { activeLoginid, authData, connectionStatus, isAuthorized } = useApiBase();

    const [symbol, setSymbol] = React.useState(MARKETS[0].symbol);
    const [window_size, setWindowSize] = React.useState(1000);
    const [menu_open, setMenuOpen] = React.useState(false);
    const [type_key, setTypeKey] = React.useState('over_under');
    const [prediction, setPrediction] = React.useState('5');
    const [stake, setStake] = React.useState('1');
    const [duration, setDuration] = React.useState('1');
    const [count, setCount] = React.useState('1');
    const [busy, setBusy] = React.useState(false);
    const [message, setMessage] = React.useState({ kind: 'info', text: '' });
    const [quotes, setQuotes] = React.useState(null);
    const [plan, setPlan] = React.useState<TBotPlan | null>(null);
    const [launching, setLaunching] = React.useState(false);
    const settings_ref = React.useRef<HTMLElement | null>(null);
    const [, render] = React.useReducer(n => n + 1, 0);

    const S = React.useRef({
        contracts: new Map(), // contract_id -> { status, sub_id }
        decimals: 2,
        digits: [],
        last_epoch: 0,
        prices: [],
        run_token: 0,
        seq: 0,
        warned_real: false,
    }).current;

    const type = TYPES[type_key];
    const currency = authData?.currency || client.currency || 'USD';
    const account_id = activeLoginid || authData?.loginid || '';
    const is_demo = authData?.is_virtual === 1 || isDemoAccount(account_id);
    const market = MARKETS.find(m => m.symbol === symbol) ?? MARKETS[0];

    const stake_n = Number(stake);
    const duration_n = Number(duration);
    const count_n = Number(count);
    const prediction_n = Number(prediction);
    const stake_valid = stake_n >= MIN_STAKE;
    const duration_valid = Number.isInteger(duration_n) && duration_n >= 1 && duration_n <= MAX_DURATION;
    const count_valid = Number.isInteger(count_n) && count_n >= 1 && count_n <= MAX_TRADES;
    const inputs_valid = stake_valid && duration_valid && count_valid;

    // A side may reject the chosen digit (Over 9 and Under 0 do not exist).
    const barrierOk = side =>
        !type.barrier || type_key !== 'over_under' || (side === 'a' ? prediction_n <= 8 : prediction_n >= 1);

    const live = React.useRef({});
    live.current = { count_n, currency, duration_n, prediction_n, stake_n, symbol, type, type_key };

    const parameters = (side, cur) => ({
        amount: cur.stake_n,
        basis: 'stake',
        contract_type: cur.type[side].code,
        currency: cur.currency,
        duration: cur.duration_n,
        duration_unit: 't',
        underlying_symbol: cur.symbol,
        ...(cur.type.barrier ? { barrier: String(cur.prediction_n) } : {}),
    });

    // The normal Run button turns into Stop and shows the contract stage, like a bot run.
    const finishRun = () => {
        const token = S.run_token;
        run_panel.setContractStage(contract_stages.CONTRACT_CLOSED);
        run_panel.setHasOpenContract(false);
        setTimeout(() => {
            if (token === S.run_token) run_panel.setIsRunning(false);
        }, 2500);
    };

    // Every update goes to the normal Transactions panel and Summary card; nothing is listed on this page.
    const onContract = poc => {
        const row = S.contracts.get(poc.contract_id);
        if (!row) return;
        transactions.pushTransaction(poc);
        try {
            summary_card.onBotContractEvent(poc);
        } catch (error) {
            // The Summary card is optional; the Transactions panel still updates.
        }
        const ended = Boolean(poc.is_sold || poc.is_expired || ['lost', 'won'].includes(poc.status));
        if (ended && row.status === 'open') {
            row.status = 'closed';
            if (row.sub_id) request({ forget: row.sub_id }).catch(() => {});
            if (!Array.from(S.contracts.values()).some(r => r.status === 'open')) finishRun();
        }
    };

    // ----- Ticks for the selected market: live price and digit circles -----
    React.useEffect(() => {
        const api = api_base.api;
        if (!api || connectionStatus !== CONNECTION_STATUS.OPENED) return undefined;
        let active = true;
        let sub_id = '';
        S.digits = [];
        S.prices = [];
        S.last_epoch = 0;
        render();

        const subscription = api.onMessage().subscribe(({ data }) => {
            if (!active || !data) return;
            if (data.msg_type === 'tick' && data.tick?.symbol === symbol) {
                const { epoch, quote, pip_size } = data.tick;
                if (epoch <= S.last_epoch) return;
                S.last_epoch = epoch;
                if (typeof pip_size === 'number') S.decimals = pip_size;
                const price = Number(quote);
                S.prices = [...S.prices, price].slice(-MAX_WINDOW - 1);
                S.digits = [...S.digits, getDigit(price, S.decimals)].slice(-MAX_WINDOW);
                render();
            } else if (data.msg_type === 'proposal_open_contract' && data.proposal_open_contract) {
                onContract(data.proposal_open_contract);
            }
        });

        request({ count: MAX_WINDOW, end: 'latest', style: 'ticks', subscribe: 1, ticks_history: symbol })
            .then(res => {
                if (!active) {
                    if (res.subscription?.id) request({ forget: res.subscription.id }).catch(() => {});
                    return;
                }
                sub_id = res.subscription?.id ?? '';
                S.decimals = typeof res.pip_size === 'number' ? res.pip_size : S.decimals;
                const prices = (res.history?.prices ?? []).map(Number);
                const times = res.history?.times ?? [];
                S.prices = prices.slice(-MAX_WINDOW - 1);
                S.digits = prices.map(p => getDigit(p, S.decimals)).slice(-MAX_WINDOW);
                S.last_epoch = Math.max(S.last_epoch, Number(times[times.length - 1]) || 0);
                render();
            })
            .catch(error => active && setMessage({ kind: 'error', text: errorMessage(error) }));

        return () => {
            active = false;
            subscription.unsubscribe();
            if (sub_id) request({ forget: sub_id }).catch(() => {});
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [symbol, connectionStatus]);

    // Contracts still open when the tab is left keep updating the Transactions panel until they settle.
    React.useEffect(
        () => () => {
            const api = api_base.api;
            if (!api || !Array.from(S.contracts.values()).some(r => r.status === 'open')) return;
            const orphan = api.onMessage().subscribe(({ data }) => {
                if (data?.msg_type === 'proposal_open_contract' && data.proposal_open_contract) {
                    onContract(data.proposal_open_contract);
                    if (!Array.from(S.contracts.values()).some(r => r.status === 'open')) orphan.unsubscribe();
                }
            });
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        []
    );

    // ----- Payout quote for one trade on each side (button shows quote x number of trades) -----
    React.useEffect(() => {
        setQuotes(null);
        if (!api_base.api || connectionStatus !== CONNECTION_STATUS.OPENED || !stake_valid || !duration_valid) {
            return undefined;
        }
        const seq = ++S.seq;
        const timer = setTimeout(async () => {
            try {
                const cur = live.current;
                const [a, b] = await Promise.all(
                    ['a', 'b'].map(side =>
                        barrierOk(side)
                            ? request({ ...parameters(side, cur), proposal: 1 }).then(res => Number(res.proposal.payout))
                            : Promise.resolve(null)
                    )
                );
                if (seq === S.seq) setQuotes({ a, b });
            } catch (error) {
                if (seq === S.seq) setMessage({ kind: 'error', text: errorMessage(error) });
            }
        }, 400);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [symbol, type_key, prediction, stake, duration, currency, connectionStatus]);

    // ----- Bulk buy: all trades are sent in the same instant so they share one entry spot -----
    const buyBulk = async side => {
        const cur = live.current;
        if (busy) return;
        if (!isAuthorized || !account_id) {
            setMessage({ kind: 'error', text: localize('Log in to your Deriv account to place trades.') });
            return;
        }
        if (!inputs_valid || !barrierOk(side)) {
            setMessage({
                kind: 'error',
                text: localize('Enter a valid stake, a duration of 1 to 10 ticks and 1 to 10 trades.'),
            });
            return;
        }
        if (!is_demo && !S.warned_real) {
            const total = (cur.stake_n * cur.count_n).toFixed(2);
            if (
                !window.confirm(
                    `This is a REAL Deriv account. Bulk Trader will place ${cur.count_n} real trade(s) (${total} ${cur.currency} in total) and you can lose money. Continue?`
                )
            ) {
                setMessage({ kind: 'info', text: localize('Real-account trading was cancelled.') });
                return;
            }
            S.warned_real = true;
        }

        setBusy(true);
        S.run_token += 1;
        summary_card.clear();
        run_panel.setIsRunning(true);
        run_panel.setHasOpenContract(true);
        run_panel.setContractStage(contract_stages.PURCHASE_SENT);
        run_panel.setActiveTabIndex(run_panel_tabs.TRANSACTIONS);
        run_panel.toggleDrawer(true);
        setMessage({ kind: 'info', text: '' });

        // Every request is created before any reply is awaited, so they all leave together.
        const results = await Promise.allSettled(
            Array.from({ length: cur.count_n }, () =>
                request({ buy: '1', parameters: parameters(side, cur), price: cur.stake_n })
            )
        );
        const bought = results.filter(r => r.status === 'fulfilled').map(r => r.value.buy);
        const first_error = results.find(r => r.status === 'rejected');

        if (!bought.length) {
            run_panel.setContractStage(contract_stages.NOT_RUNNING);
            run_panel.setHasOpenContract(false);
            run_panel.setIsRunning(false);
            setMessage({ kind: 'error', text: errorMessage(first_error?.reason) });
            setBusy(false);
            return;
        }

        run_panel.setContractStage(contract_stages.PURCHASE_RECEIVED);
        // Register every contract first so updates that arrive straight away are not missed.
        bought.forEach(buy => S.contracts.set(buy.contract_id, { status: 'open' }));
        await Promise.all(
            bought.map(async buy => {
                try {
                    const sub = await request({ contract_id: buy.contract_id, proposal_open_contract: 1, subscribe: 1 });
                    const row = S.contracts.get(buy.contract_id);
                    if (row) row.sub_id = sub.subscription?.id;
                    if (sub.proposal_open_contract) onContract(sub.proposal_open_contract);
                } catch (error) {
                    // The contract still settles; its result just will not stream in.
                }
            })
        );

        const failed = results.length - bought.length;
        setMessage({
            kind: 'info',
            text: failed
                ? `${bought.length} ${localize('of')} ${results.length} ${localize('trades placed')} · ${errorMessage(first_error?.reason)}`
                : '',
        });
        setBusy(false);
    };

    // A signal loaded from AI Signals: fills the settings and remembers which side the bot should trade.
    const loadSignal = signal => {
        const { candidate } = signal;
        const key = candidate.family === 'evenodd' ? 'even_odd' : 'over_under';
        setSymbol(signal.market.symbol);
        setTypeKey(key);
        if (candidate.barrier !== undefined) setPrediction(String(candidate.barrier));
        setPlan({ prediction: candidate.barrier, side: candidate.side, symbol: signal.market.symbol, type_key: key });
        setTimeout(() => settings_ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    };

    // Launch Bot only shows while the settings still match the loaded signal.
    const plan_valid =
        !!plan &&
        plan.symbol === symbol &&
        plan.type_key === type_key &&
        (plan.prediction === undefined || plan.prediction === prediction_n);

    // Launch Bot: open the bot in Bot Builder and press the normal Run button.
    const launchPlanBot = async () => {
        if (!plan_valid || launching) return;
        if (!isAuthorized || !account_id) {
            setMessage({ kind: 'error', text: localize('Log in to your Deriv account to place trades.') });
            return;
        }
        if (!stake_valid || !duration_valid) {
            setMessage({ kind: 'error', text: localize('Enter a valid stake and a duration of 1 to 10 ticks.') });
            return;
        }
        const settings = botSettings(stake_n);
        if (
            !is_demo &&
            !window.confirm(
                `Launch Bot will start a bot on your REAL Deriv account: ${market.name}, stake ${settings.stake}, martingale x${settings.martingale}, stop loss ${settings.stop_loss}. You can lose money. Continue?`
            )
        ) {
            return;
        }
        setMessage({ kind: 'info', text: '' });
        setLaunching(true);
        try {
            await launchBot({
                duration: duration_n,
                market,
                plan,
                stake: stake_n,
                stores: { blockly_store, dashboard, load_modal, run_panel },
            });
        } catch (error) {
            setMessage({
                kind: 'error',
                text: `${localize('Could not launch')}: ${error?.message ?? ''} ${localize('Open Bot Builder and press Run.')}`,
            });
        } finally {
            setLaunching(false);
        }
    };

    // ----- View data -----
    // The circles use the last `window_size` ticks of the buffer, so changing it recalculates at once.
    const digits = S.digits.slice(-window_size);
    const prices = S.prices.slice(-window_size - 1);
    const total = digits.length;
    const counts = Array.from({ length: 10 }, () => 0);
    digits.forEach(d => (counts[d] += 1));
    const ranking = counts.map((_, i) => i).sort((a, b) => counts[b] - counts[a] || a - b);
    const most = ranking[0];
    const least = ranking[9];
    const cursor = total ? digits[total - 1] : -1;

    const price = prices[prices.length - 1];
    const price_text = price !== undefined ? price.toFixed(S.decimals) : '';
    const status_text =
        message.text || (isAuthorized ? '' : localize('Log in to Deriv to trade. Live prices stay visible meanwhile.'));
    const payoutText = (side, quote) =>
        !barrierOk(side)
            ? localize('Not available')
            : quote === null || quote === undefined
              ? localize('Loading...')
              : `${(quote * (count_valid ? count_n : 1)).toFixed(2)} ${currency}`;

    return (
        <div className='bulk-trader'>
            <div className='bt__grid'>
                <section className='bt__card bt__analysis'>
                    <div className='bt__market'>
                        <button
                            className='bt__market-button'
                            disabled={busy}
                            onClick={() => setMenuOpen(open => !open)}
                            type='button'
                        >
                            <span className='bt__market-icon'>
                                <svg
                                    fill='none'
                                    height='30'
                                    stroke='#1fb5a5'
                                    strokeLinecap='round'
                                    strokeWidth='2.4'
                                    viewBox='0 0 34 34'
                                    width='30'
                                >
                                    <path d='M9 4v5M9 21v6M24 8v4M24 26v4' />
                                    <rect height='12' rx='1.5' width='8' x='5' y='9' />
                                    <rect height='14' rx='1.5' width='8' x='20' y='12' />
                                </svg>
                                <i>{market.short}</i>
                            </span>
                            <b className='bt__market-name'>{market.name}</b>
                            <svg className={clsx('bt__chevron', { 'is-open': menu_open })} viewBox='0 0 24 24'>
                                <path d='M6 9l6 6 6-6' />
                            </svg>
                            <span className='bt__quote'>
                                {price !== undefined ? (
                                    <>
                                        {price_text.slice(0, -1)}
                                        <em>{price_text.slice(-1)}</em>
                                    </>
                                ) : (
                                    '—'
                                )}
                            </span>
                        </button>
                        {menu_open && (
                            <div className='bt__menu' role='listbox'>
                                {MARKETS.map(m => (
                                    <button
                                        className={clsx('bt__menu-item', { 'is-active': m.symbol === symbol })}
                                        key={m.symbol}
                                        onClick={() => {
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

                    <div className='bt__head'>
                        <h3>{localize('Digit Distribution')}</h3>
                        <label className='bt__ticks'>
                            <span>TICKS</span>
                            <select onChange={e => setWindowSize(Number(e.target.value))} value={window_size}>
                                {WINDOWS.map(n => (
                                    <option key={n} value={n}>
                                        {n}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>
                    <div className='bt__rings'>
                        {counts.map((n, i) => {
                            const share = pct(n, total);
                            const ring = i === most ? 'most' : i === least ? 'least' : '';
                            const arc = ring ? Math.min(0.9, (share / (pct(counts[most], total) || 1)) * 0.55) : 0;
                            return (
                                <div className={clsx('bt__ring', { 'is-current': i === cursor })} key={i}>
                                    <svg viewBox='0 0 50 50'>
                                        {ring && (
                                            <circle
                                                className={`is-${ring}`}
                                                cx='25'
                                                cy='25'
                                                r='21'
                                                strokeDasharray={`${(arc * CIRCUMFERENCE).toFixed(1)} ${CIRCUMFERENCE}`}
                                            />
                                        )}
                                    </svg>
                                    <span>
                                        {i}
                                        <i>{share.toFixed(1)}%</i>
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </section>

                <section className='bt__card' ref={settings_ref}>
                    <div className='bt__fields'>
                        <label className='is-wide'>
                            <span>{localize('Trade Type')}</span>
                            <select disabled={busy} onChange={e => setTypeKey(e.target.value)} value={type_key}>
                                {Object.entries(TYPES).map(([key, t]) => (
                                    <option key={key} value={key}>
                                        {t.name}
                                    </option>
                                ))}
                            </select>
                        </label>
                        {type.barrier && (
                            <label>
                                <span>{localize('Prediction (digit)')}</span>
                                <select disabled={busy} onChange={e => setPrediction(e.target.value)} value={prediction}>
                                    {Array.from({ length: 10 }, (_, i) => (
                                        <option key={i} value={i}>
                                            {i}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}
                        <label>
                            <span>
                                {localize('Stake')} ({currency})
                            </span>
                            <input
                                disabled={busy}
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
                                disabled={busy}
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
                            <span>
                                {localize('Number of trades')} (1-{MAX_TRADES})
                            </span>
                            <input
                                disabled={busy}
                                inputMode='numeric'
                                max={MAX_TRADES}
                                min={1}
                                onChange={e => setCount(e.target.value)}
                                step='1'
                                type='number'
                                value={count}
                            />
                        </label>
                    </div>
                    {status_text && <div className={clsx('bt__message', `is-${message.kind}`)}>{status_text}</div>}
                    <div className='bt__actions'>
                        {['a', 'b'].map(side => (
                            <button
                                className={side === 'a' ? 'is-a' : 'is-b'}
                                disabled={busy || !inputs_valid || !barrierOk(side)}
                                key={side}
                                onClick={() => buyBulk(side)}
                                type='button'
                            >
                                <b>
                                    {type[side].label}
                                    {type.barrier ? ` ${prediction}` : ''}
                                </b>
                                <span>
                                    {localize('Payout')} <em>{payoutText(side, quotes?.[side])}</em>
                                </span>
                            </button>
                        ))}
                    </div>
                    {plan_valid && (
                        <button
                            className='bt__launch'
                            disabled={launching || busy || !stake_valid || !duration_valid}
                            onClick={launchPlanBot}
                            type='button'
                        >
                            {launching ? localize('Launching...') : localize('Launch Bot')}
                        </button>
                    )}
                </section>

                <BulkSignals onLoad={loadSignal} />
            </div>
        </div>
    );
});

export default BulkTrader;