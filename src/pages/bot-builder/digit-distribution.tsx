// @ts-nocheck — vendored bot code with known upstream type gaps; see AGENTS.md
import React from 'react';
import clsx from 'clsx';
import { api_base } from '@/external/bot-skeleton';
import { CONNECTION_STATUS } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';
import { useApiBase } from '@/hooks/useApiBase';
import { localize } from '@deriv-com/translations';
import { DIGIT_WINDOW, getDigit, MARKETS } from '../manual-digit-trader/manual-digit-trader-data';
import './digit-distribution.scss';

// Fired by the toolbar button (workspace-group.tsx) to open/close the popup.
export const DIGIT_DISTRIBUTION_TOGGLE = 'vintel:digit-distribution:toggle';

const TICK_OPTIONS = [100, 500, 1000, 2000];
const DEFAULT_SYMBOL = '1HZ25V';
const CIRCUMFERENCE = 2 * Math.PI * 21;

const request = async payload => {
    const api = api_base.api;
    if (!api) throw new Error('Connecting to Deriv...');
    const response = await api.send(payload);
    if (response?.error) throw new Error(response.error.message || 'Deriv request failed.');
    return response;
};

// The market chosen in "1. Trade parameters".
const readBlockSymbol = () =>
    window.Blockly?.derivWorkspace
        ?.getAllBlocks?.(false)
        .find(block => block.type === 'trade_definition_market')
        ?.getFieldValue('SYMBOL_LIST') || '';

const pct = (n, total) => (total ? (n / total) * 100 : 0);

const DigitDistribution = () => {
    const { connectionStatus } = useApiBase();
    const [open, setOpen] = React.useState(false);
    const [symbol, setSymbol] = React.useState(() => readBlockSymbol() || DEFAULT_SYMBOL);
    const [window_size, setWindowSize] = React.useState(DIGIT_WINDOW);
    const [historyStatus, setHistoryStatus] = React.useState('loading');
    const [pos, setPos] = React.useState(null);
    const [, render] = React.useReducer(n => n + 1, 0);
    const data = React.useRef({ decimals: 2, digits: [], last_epoch: 0, prices: [] }).current;
    const drag = React.useRef(null);

    // Toolbar button toggles the popup; opening re-reads the market from Trade parameters.
    React.useEffect(() => {
        const toggle = () =>
            setOpen(was_open => {
                if (!was_open) setSymbol(readBlockSymbol() || DEFAULT_SYMBOL);
                return !was_open;
            });
        window.addEventListener(DIGIT_DISTRIBUTION_TOGGLE, toggle);
        return () => window.removeEventListener(DIGIT_DISTRIBUTION_TOGGLE, toggle);
    }, []);

    // Follow market changes made in Trade parameters while the popup is open.
    React.useEffect(() => {
        const workspace = window.Blockly?.derivWorkspace;
        if (!open || !workspace) return undefined;
        const listener = event => {
            if (event.type === 'change' && event.name === 'SYMBOL_LIST') {
                const next = readBlockSymbol();
                if (next) setSymbol(next);
            }
        };
        workspace.addChangeListener(listener);
        return () => workspace.removeChangeListener(listener);
    }, [open]);

    // Last N ticks for the market, kept live.
    React.useEffect(() => {
        const api = api_base.api;
        if (!open || !api || connectionStatus !== CONNECTION_STATUS.OPENED) return undefined;
        let active = true;
        let sub_id = '';
        let historyLoaded = false;
        const pendingTicks = [];
        data.digits = [];
        data.prices = [];
        data.last_epoch = 0;
        setHistoryStatus('loading');
        render();

        const appendTick = tick => {
            const { epoch, quote, pip_size } = tick;
            if (Number(epoch) <= data.last_epoch) return;
            data.last_epoch = Number(epoch);
            if (typeof pip_size === 'number') data.decimals = pip_size;
            const price = Number(quote);
            data.prices = [...data.prices, price].slice(-window_size - 1);
            data.digits = [...data.digits, getDigit(price, data.decimals)].slice(-window_size);
        };

        const subscription = api.onMessage().subscribe(({ data: msg }) => {
            if (!active || msg?.msg_type !== 'tick' || msg.tick?.symbol !== symbol) return;
            if (!historyLoaded) {
                pendingTicks.push(msg.tick);
                return;
            }
            appendTick(msg.tick);
            render();
        });

        (async () => {
            try {
                // Match Manual Digit Trader: fetch the selected number of historical ticks
                // first, then keep the same market updated from the live tick stream.
                let res;
                try {
                    res = await request({
                        count: window_size,
                        end: 'latest',
                        style: 'ticks',
                        subscribe: 1,
                        ticks_history: symbol,
                    });
                } catch (combinedError) {
                    // Some socket/API states reject a history request when history and
                    // subscription are combined. Recover by separating the two requests.
                    res = await request({
                        count: window_size,
                        end: 'latest',
                        style: 'ticks',
                        ticks_history: symbol,
                    });
                    if (!active) return;
                    const live = await request({ ticks: symbol, subscribe: 1 });
                    if (live.subscription?.id) sub_id = live.subscription.id;
                }
                if (!active) {
                    if (res.subscription?.id) request({ forget: res.subscription.id }).catch(() => {});
                    if (sub_id) request({ forget: sub_id }).catch(() => {});
                    return;
                }
                if (res.subscription?.id) sub_id = res.subscription.id;
                data.decimals = typeof res.pip_size === 'number' ? res.pip_size : data.decimals;
                const prices = (res.history?.prices ?? []).map(Number).filter(Number.isFinite);
                const times = res.history?.times ?? [];
                data.prices = prices.slice(-window_size - 1);
                data.digits = prices.map(p => getDigit(p, data.decimals)).slice(-window_size);
                data.last_epoch = Number(times[times.length - 1]) || 0;
                // Apply ticks received while history was loading, in chronological order.
                pendingTicks
                    .sort((a, b) => Number(a.epoch) - Number(b.epoch))
                    .forEach(appendTick);
                historyLoaded = true;
                setHistoryStatus('live');
                render();
            } catch (error) {
                historyLoaded = true;
                setHistoryStatus('error');
                pendingTicks
                    .sort((a, b) => Number(a.epoch) - Number(b.epoch))
                    .forEach(appendTick);
                render();
            }
        })();

        return () => {
            active = false;
            subscription.unsubscribe();
            if (sub_id) request({ forget: sub_id }).catch(() => {});
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, symbol, window_size, connectionStatus]);

    if (!open) return null;

    const { digits, prices, decimals } = data;
    const total = digits.length;
    const counts = Array.from({ length: 10 }, () => 0);
    digits.forEach(d => (counts[d] += 1));
    const ranking = counts.map((_, i) => i).sort((a, b) => counts[b] - counts[a] || a - b);
    const most = ranking[0];
    const least = ranking[9];
    const current = total ? digits[total - 1] : -1;

    const even = digits.filter(d => d % 2 === 0).length;
    const over = digits.filter(d => d > 4).length; // Over 4 = digits 5-9
    let rise = 0;
    let fall = 0;
    for (let i = 1; i < prices.length; i += 1) {
        if (prices[i] > prices[i - 1]) rise += 1;
        else if (prices[i] < prices[i - 1]) fall += 1;
    }
    const moves = rise + fall;

    const market = MARKETS.find(m => m.symbol === symbol);
    const last_price = prices.length ? prices[prices.length - 1].toFixed(decimals) : '';
    const bars = [
        { left: ['EVEN', pct(even, total)], right: ['ODD', pct(total - even, total)] },
        { left: ['RISE', pct(rise, moves)], right: ['FALL', pct(fall, moves)] },
        { left: ['OVER 4', pct(over, total)], right: ['UNDER 5', pct(total - over, total)] },
    ];

    const onPointerDown = e => {
        const box = e.currentTarget.parentElement.getBoundingClientRect();
        drag.current = { dx: e.clientX - box.left, dy: e.clientY - box.top };
        e.currentTarget.setPointerCapture(e.pointerId);
    };
    const onPointerMove = e => {
        if (!drag.current) return;
        const x = Math.max(0, Math.min(window.innerWidth - 60, e.clientX - drag.current.dx));
        const y = Math.max(0, Math.min(window.innerHeight - 60, e.clientY - drag.current.dy));
        setPos({ x, y });
    };
    const onPointerUp = () => {
        drag.current = null;
    };

    return (
        <div
            className='digit-distribution'
            style={pos ? { left: pos.x, top: pos.y, transform: 'none' } : undefined}
            data-testid='dt_digit_distribution'
        >
            <div
                className='digit-distribution__header'
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
            >
                <h3>{localize('Digit Distribution')}</h3>
                <div className='digit-distribution__ticks' onPointerDown={e => e.stopPropagation()}>
                    <span>TICKS</span>
                    <select value={window_size} onChange={e => setWindowSize(Number(e.target.value))}>
                        {TICK_OPTIONS.map(n => (
                            <option key={n} value={n}>
                                {n}
                            </option>
                        ))}
                    </select>
                </div>
                <button
                    type='button'
                    className='digit-distribution__close'
                    aria-label={localize('Close')}
                    onPointerDown={e => e.stopPropagation()}
                    onClick={() => setOpen(false)}
                >
                    <svg viewBox='0 0 24 24'>
                        <path d='M6 6l12 12M18 6L6 18' />
                    </svg>
                </button>
            </div>

            <div className='digit-distribution__body'>
                <div className='digit-distribution__top'>
                    <div className='digit-distribution__market'>
                        <small>{localize('SELECTED MARKET')}</small>
                        <b>{market?.name ?? symbol}</b>
                        <small className='digit-distribution__status' role='status'>
                            {historyStatus === 'loading'
                                ? `${localize('Loading last')} ${window_size.toLocaleString()} ${localize('ticks...')}`
                                : historyStatus === 'error'
                                  ? localize('History unavailable · showing live ticks')
                                  : `${digits.length.toLocaleString()} / ${window_size.toLocaleString()} ${localize('ticks analysed')} · ${localize('Live')}`}
                        </small>
                    </div>
                    <div className='digit-distribution__price'>
                        <small>{localize('CURRENT PRICE')}</small>
                        <b>
                            {last_price.slice(0, -1)}
                            <i>{last_price.slice(-1)}</i>
                        </b>
                    </div>
                </div>

                <div className='digit-distribution__rings'>
                    {counts.map((n, i) => {
                        const share = pct(n, total);
                        const ring = i === most ? 'most' : i === least ? 'least' : '';
                        const arc = ring ? Math.min(0.9, (share / (pct(counts[most], total) || 1)) * 0.55) : 0;
                        return (
                            <div
                                key={i}
                                className={clsx('digit-distribution__ring', { 'is-current': i === current })}
                            >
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

                <div className='digit-distribution__pattern'>
                    {digits.slice(-10).map((d, i, arr) => (
                        <div
                            key={`${i}-${d}`}
                            className={clsx(d % 2 === 0 ? 'is-even' : 'is-odd', { 'is-latest': i === arr.length - 1 })}
                        >
                            {d}
                        </div>
                    ))}
                </div>

                {bars.map(({ left, right }) => (
                    <div className='digit-distribution__bar' key={left[0]}>
                        <div className='digit-distribution__bar-labels'>
                            <b className='is-left'>
                                {left[0]} {left[1].toFixed(1)}%
                            </b>
                            <b className='is-right'>
                                {right[0]} {right[1].toFixed(1)}%
                            </b>
                        </div>
                        <div className='digit-distribution__bar-track'>
                            <span style={{ width: `${left[1] || 50}%` }} />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default DigitDistribution;
