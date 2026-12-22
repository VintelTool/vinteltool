import React, { useCallback, useEffect, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { DBOT_TABS } from '@/constants/bot-contents';
import { api_base } from '@/external/bot-skeleton';
import { useStore } from '@/hooks/useStore';
import { localize } from '@deriv-com/translations';
import {
    bestForFamily,
    botName,
    buildBotXml,
    DEFAULT_SETTINGS,
    digitsFromPrices,
    FAMILY_LABELS,
    SCAN_MARKETS,
    SIGNAL_VALID_SECONDS,
    type TFamilyId,
    type TScanResult,
} from './scanner-core';
import './ai-scanner.scss';

type THistory = { history?: { prices?: Array<number | string> }; pip_size?: number };
type TPhase = 'idle' | 'scanning' | 'done';

const FAMILIES = Object.keys(FAMILY_LABELS) as TFamilyId[];
const TIP_KEY = 'ai_scanner_tip_seen';

const fetchDigits = async (symbol: string): Promise<number[] | null> => {
    const api = api_base.api as unknown as { send: (payload: Record<string, unknown>) => Promise<THistory> } | null;
    if (!api) return null;
    try {
        const response = await api.send({ ticks_history: symbol, count: 100, end: 'latest', style: 'ticks' });
        const prices = response.history?.prices?.map(Number).filter(Number.isFinite) ?? [];
        const pip_size = response.pip_size ?? (api_base.pip_sizes as Record<string, number>)?.[symbol];
        if (typeof pip_size !== 'number' || prices.length < 50) return null;
        return digitsFromPrices(prices, pip_size);
    } catch {
        return null;
    }
};

const mmss = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
const percent = (value: number) => `${Math.round(value * 100)}%`;

const Arrow = () => (
    <svg viewBox='0 0 24 24' width='22' height='22' aria-hidden='true'>
        <path d='M5 12h14' />
        <path d='m12 5 7 7-7 7' />
    </svg>
);
const Back = () => (
    <svg viewBox='0 0 24 24' width='16' height='16' aria-hidden='true'>
        <path d='m12 19-7-7 7-7' />
        <path d='M19 12H5' />
    </svg>
);
const Radar = () => (
    <svg viewBox='0 0 24 24' width='34' height='34' aria-hidden='true'>
        <path d='M19.07 4.93A10 10 0 0 0 6.99 3.34' />
        <path d='M4 6h.01' />
        <path d='M2.29 9.62A10 10 0 1 0 21.31 8.35' />
        <path d='M16.24 7.76A6 6 0 1 0 8.23 16.67' />
        <path d='M12 18h.01' />
        <path d='M17.99 11.66A6 6 0 0 1 15.77 16.67' />
        <circle cx='12' cy='12' r='2' />
        <path d='m13.41 10.59 5.66-5.66' />
    </svg>
);
const Check = () => (
    <svg viewBox='0 0 24 24' width='34' height='34' aria-hidden='true'>
        <path d='M20 6 9 17l-5-5' />
    </svg>
);

const AiScanner = observer(() => {
    const { dashboard, load_modal, blockly_store } = useStore();

    const [is_open, setIsOpen] = useState(false);
    const [show_tip, setShowTip] = useState(false);
    const [family, setFamily] = useState<TFamilyId | null>(null);
    const [symbols, setSymbols] = useState<string[]>(SCAN_MARKETS.map(m => m.symbol));
    const [phase, setPhase] = useState<TPhase>('idle');
    const [progress, setProgress] = useState({ index: 0, name: '' });
    const [signal, setSignal] = useState<TScanResult | null>(null);
    const [expires_at, setExpiresAt] = useState(0);
    const [now, setNow] = useState(Date.now());
    const [error, setError] = useState('');
    const [is_params_open, setIsParamsOpen] = useState(false);
    const [params, setParams] = useState({
        stake: String(DEFAULT_SETTINGS.stake),
        martingale: String(DEFAULT_SETTINGS.martingale),
        wins: String(DEFAULT_SETTINGS.stop_after_wins),
        loss: String(DEFAULT_SETTINGS.stop_loss),
        use_martingale: true,
    });
    const scan_id = useRef(0);
    const orb_drag = useRef<{
        pointer_id: number;
        start_x: number;
        start_y: number;
        left: number;
        top: number;
        moved: boolean;
    } | null>(null);
    const suppress_orb_click = useRef(false);
    const [orb_position, setOrbPosition] = useState<{ left: number; top: number } | null>(null);

    // Pointer events support mouse, pen and touch. A tap still opens the scanner;
    // moving the orb past the drag threshold repositions it instead.
    const onOrbPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        const rect = event.currentTarget.getBoundingClientRect();
        orb_drag.current = {
            pointer_id: event.pointerId,
            start_x: event.clientX,
            start_y: event.clientY,
            left: rect.left,
            top: rect.top,
            moved: false,
        };
        suppress_orb_click.current = false;
        event.currentTarget.setPointerCapture(event.pointerId);
    };

    const onOrbPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
        const drag = orb_drag.current;
        if (!drag || drag.pointer_id !== event.pointerId) return;
        const dx = event.clientX - drag.start_x;
        const dy = event.clientY - drag.start_y;
        if (!drag.moved && Math.hypot(dx, dy) < 5) return;
        drag.moved = true;
        suppress_orb_click.current = true;
        const rect = event.currentTarget.getBoundingClientRect();
        const max_left = Math.max(0, window.innerWidth - rect.width);
        const max_top = Math.max(0, window.innerHeight - rect.height);
        setOrbPosition({
            left: Math.min(max_left, Math.max(0, drag.left + dx)),
            top: Math.min(max_top, Math.max(0, drag.top + dy)),
        });
        event.preventDefault();
    };

    const onOrbPointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
        if (orb_drag.current?.pointer_id !== event.pointerId) return;
        const moved = orb_drag.current.moved;
        orb_drag.current = null;
        if (moved) {
            suppress_orb_click.current = true;
            window.setTimeout(() => {
                suppress_orb_click.current = false;
            }, 0);
        }
    };

    const onOrbClick = () => {
        if (suppress_orb_click.current) {
            suppress_orb_click.current = false;
            return;
        }
        open();
    };

    // Automatic tooltip: once per browser session, a moment after the page loads.
    useEffect(() => {
        let seen = false;
        try {
            seen = sessionStorage.getItem(TIP_KEY) === '1';
        } catch {
            /* storage unavailable: just show it */
        }
        if (seen) return;
        const show = window.setTimeout(() => setShowTip(true), 1500);
        const hide = window.setTimeout(() => {
            setShowTip(false);
            try {
                sessionStorage.setItem(TIP_KEY, '1');
            } catch {
                /* ignore */
            }
        }, 10000);
        return () => {
            window.clearTimeout(show);
            window.clearTimeout(hide);
        };
    }, []);

    // Countdown for the signal.
    useEffect(() => {
        if (phase !== 'done') return;
        const timer = window.setInterval(() => setNow(Date.now()), 500);
        return () => window.clearInterval(timer);
    }, [phase]);

    const seconds_left = phase === 'done' ? Math.max(0, Math.round((expires_at - now) / 1000)) : 0;
    const is_expired = phase === 'done' && seconds_left === 0;

    const reset = useCallback(() => {
        scan_id.current += 1;
        setPhase('idle');
        setSignal(null);
        setError('');
    }, []);

    const close = () => {
        reset();
        setIsOpen(false);
        setIsParamsOpen(false);
    };

    const open = () => {
        setShowTip(false);
        try {
            sessionStorage.setItem(TIP_KEY, '1');
        } catch {
            /* ignore */
        }
        setFamily(null);
        reset();
        setIsOpen(true);
    };

    const scan = async () => {
        if (!family) return;
        const id = ++scan_id.current;
        const list = SCAN_MARKETS.filter(market => symbols.includes(market.symbol));
        const feeds = new Map<string, number[]>();
        setPhase('scanning');
        setSignal(null);
        setError('');
        for (let index = 0; index < list.length; index++) {
            setProgress({ index: index + 1, name: list[index].name });
            const digits = await fetchDigits(list[index].symbol);
            if (id !== scan_id.current) return; // closed or changed while scanning
            if (digits) feeds.set(list[index].symbol, digits);
        }
        const best = bestForFamily(feeds, family);
        if (!best) {
            setPhase('idle');
            setError(localize('No market data yet. Check your connection and scan again.'));
            return;
        }
        setSignal(best);
        setExpiresAt(Date.now() + SIGNAL_VALID_SECONDS * 1000);
        setNow(Date.now());
        setPhase('done');
    };

    const stake = Number(params.stake);
    const wins = Math.floor(Number(params.wins));
    const loss = Number(params.loss);
    const martingale = params.use_martingale ? Number(params.martingale) : 1;
    const is_valid = stake >= 0.35 && wins >= 1 && loss > 0 && martingale >= 1;

    const loadIntoBuilder = () => {
        if (!signal || !is_valid) return;
        load_modal.setPendingFreeBot({
            name: botName(signal),
            xml: buildBotXml(signal, { stake, stop_after_wins: wins, stop_loss: loss, martingale }),
        });
        dashboard.setActiveTab(DBOT_TABS.BOT_BUILDER);
        if (!blockly_store.is_loading) void load_modal.loadPendingFreeBot();
        close();
    };

    const field = (key: 'stake' | 'martingale' | 'wins' | 'loss', label: string, step: string, disabled = false) => (
        <label className='ai-scanner__field'>
            <span>{label}</span>
            <input
                type='number'
                inputMode='decimal'
                min='0'
                step={step}
                disabled={disabled}
                value={params[key]}
                onChange={e => setParams(prev => ({ ...prev, [key]: e.target.value }))}
            />
        </label>
    );

    const is_busy = phase === 'scanning';
    const is_found = phase === 'done' && !is_expired;

    return (
        <>
            {show_tip && !is_open && (
                <button type='button' className='ai-scanner__tip' onClick={open}>
                    <span className='ai-scanner__tip-icon' aria-hidden='true'>
                        🤖
                    </span>
                    <span>
                        <strong>{localize('AI Market Scanner')}</strong>
                        <small>{localize('Click here to find optimal trading opportunities!')}</small>
                    </span>
                </button>
            )}

            <button
                type='button'
                className='ai-scanner__orb'
                onClick={onOrbClick}
                onPointerDown={onOrbPointerDown}
                onPointerMove={onOrbPointerMove}
                onPointerUp={onOrbPointerUp}
                onPointerCancel={onOrbPointerUp}
                style={orb_position ? { left: `${orb_position.left}px`, top: `${orb_position.top}px`, right: 'auto', bottom: 'auto' } : undefined}
                aria-label={localize('AI Market Scanner')}
            >
                AI
                <i aria-hidden='true' />
            </button>

            {is_open && (
                <div className='ai-scanner__scrim' onClick={e => e.target === e.currentTarget && close()}>
                    <section className='ai-scanner__modal' role='dialog' aria-label={localize('Smart Scan')}>
                        {!family ? (
                            <>
                                <header className='ai-scanner__head'>
                                    <strong>{localize('Smart Scan')}</strong>
                                    <button type='button' className='ai-scanner__x' onClick={close} aria-label={localize('Close')}>
                                        ✕
                                    </button>
                                </header>
                                <div className='ai-scanner__body'>
                                    <div className='ai-scanner__step'>{localize('Step 1 of 2')}</div>
                                    <h3>{localize('Choose your scan type')}</h3>
                                    <p className='ai-scanner__sub'>{localize('Select a type to open its market scanner.')}</p>
                                    {FAMILIES.map(id => (
                                        <button key={id} type='button' className='ai-scanner__type' onClick={() => setFamily(id)}>
                                            {FAMILY_LABELS[id]}
                                            <Arrow />
                                        </button>
                                    ))}
                                </div>
                            </>
                        ) : (
                            <>
                                <header className='ai-scanner__head'>
                                    <strong>{localize('Smart Scan')}</strong>
                                    <button
                                        type='button'
                                        className='ai-scanner__ghost'
                                        onClick={() => {
                                            reset();
                                            setFamily(null);
                                        }}
                                    >
                                        <Back />
                                        {localize('Back')}
                                    </button>
                                    <button type='button' className='ai-scanner__x' onClick={close} aria-label={localize('Close')}>
                                        ✕
                                    </button>
                                </header>
                                <div className='ai-scanner__body'>
                                    <div className='ai-scanner__row'>
                                        <div>
                                            <div className='ai-scanner__step'>{localize('Step 2 of 2')}</div>
                                            <h3>{FAMILY_LABELS[family]}</h3>
                                        </div>
                                        <button
                                            type='button'
                                            className='ai-scanner__change'
                                            disabled={is_busy}
                                            onClick={() => {
                                                reset();
                                                setFamily(null);
                                            }}
                                        >
                                            <Back />
                                            {localize('Change type')}
                                        </button>
                                    </div>

                                    <details className='ai-scanner__markets'>
                                        <summary>
                                            {localize('Markets to scan')} ({symbols.length}/{SCAN_MARKETS.length})
                                        </summary>
                                        <div className='ai-scanner__chips'>
                                            {SCAN_MARKETS.map(market => (
                                                <button
                                                    key={market.symbol}
                                                    type='button'
                                                    title={market.name}
                                                    disabled={is_busy}
                                                    aria-pressed={symbols.includes(market.symbol)}
                                                    className={`ai-scanner__chip${symbols.includes(market.symbol) ? ' ai-scanner__chip--on' : ''}`}
                                                    onClick={() =>
                                                        setSymbols(prev =>
                                                            prev.includes(market.symbol)
                                                                ? prev.filter(s => s !== market.symbol)
                                                                : [...prev, market.symbol]
                                                        )
                                                    }
                                                >
                                                    {market.symbol}
                                                </button>
                                            ))}
                                            <button
                                                type='button'
                                                className='ai-scanner__all'
                                                disabled={is_busy}
                                                onClick={() =>
                                                    setSymbols(
                                                        symbols.length === SCAN_MARKETS.length ? [] : SCAN_MARKETS.map(m => m.symbol)
                                                    )
                                                }
                                            >
                                                {symbols.length === SCAN_MARKETS.length ? localize('Clear') : localize('Select all')}
                                            </button>
                                        </div>
                                    </details>

                                    <div
                                        className={[
                                            'ai-scanner__radar',
                                            is_busy ? 'ai-scanner__radar--live' : '',
                                            is_found ? 'ai-scanner__radar--done' : '',
                                        ].join(' ')}
                                    >
                                        <span className='ai-scanner__sweep' />
                                        <span className='ai-scanner__dot' />
                                        <span className='ai-scanner__core'>{is_found ? <Check /> : <Radar />}</span>
                                    </div>

                                    <div className='ai-scanner__status' aria-live='polite'>
                                        {is_busy && (
                                            <>
                                                <small className='ai-scanner__live'>{localize('Live scan')}</small>
                                                <b>{localize('Searching for a setup')}</b>
                                                <span>
                                                    {progress.name} {progress.index}/{symbols.length}
                                                </span>
                                            </>
                                        )}
                                        {phase === 'done' && signal && (
                                            <>
                                                <small className={is_expired ? '' : 'ai-scanner__ok'}>
                                                    {is_expired ? localize('Signal expired') : localize('Signal found')}
                                                </small>
                                                <b>{signal.name}</b>
                                                <span>
                                                    {is_expired
                                                        ? localize('Scan again for a fresh reading')
                                                        : `${signal.candidate.label} · ${percent(signal.rate)} / ${percent(signal.recent_rate)}`}
                                                </span>
                                                {!is_expired && (
                                                    <em className='ai-scanner__pill'>
                                                        {localize('Expires in')} {mmss(seconds_left)}
                                                    </em>
                                                )}
                                            </>
                                        )}
                                        {phase === 'idle' && (
                                            <>
                                                <small>{localize('Standby')}</small>
                                                <b>{localize('Ready when you are')}</b>
                                                {error && <span className='ai-scanner__error'>{error}</span>}
                                            </>
                                        )}
                                    </div>

                                    {is_busy && (
                                        <div className='ai-scanner__progress'>
                                            <i style={{ width: `${Math.round((progress.index / Math.max(1, symbols.length)) * 100)}%` }} />
                                        </div>
                                    )}

                                    {is_found ? (
                                        <button type='button' className='ai-scanner__cta ai-scanner__cta--go' onClick={() => setIsParamsOpen(true)}>
                                            {localize('Load Scanner Bot')} · {mmss(seconds_left)}
                                        </button>
                                    ) : (
                                        <button
                                            type='button'
                                            className='ai-scanner__cta'
                                            disabled={is_busy || !symbols.length}
                                            onClick={scan}
                                        >
                                            {is_busy ? localize('Scanning Markets…') : localize('Scan Markets')}
                                        </button>
                                    )}
                                </div>
                            </>
                        )}
                    </section>

                    {is_params_open && (
                        <div className='ai-scanner__scrim ai-scanner__scrim--top' onClick={e => e.stopPropagation()}>
                            <div className='ai-scanner__pop' role='dialog' aria-label={localize('Scanner Parameters')}>
                                <h4>{localize('Scanner Parameters')}</h4>
                                <div className='ai-scanner__grid'>
                                    {field('stake', localize('Stake'), '0.01')}
                                    {field('martingale', localize('Martingale'), '0.1', !params.use_martingale)}
                                    {field('wins', localize('Number of wins'), '1')}
                                    {field('loss', localize('Stop loss'), '1')}
                                    <div className='ai-scanner__toggle'>
                                        <span>{localize('Use Martingale')}</span>
                                        <button
                                            type='button'
                                            role='switch'
                                            aria-checked={params.use_martingale}
                                            aria-label={localize('Use Martingale')}
                                            className={`ai-scanner__switch${params.use_martingale ? ' ai-scanner__switch--on' : ''}`}
                                            onClick={() => setParams(prev => ({ ...prev, use_martingale: !prev.use_martingale }))}
                                        />
                                    </div>
                                </div>
                                <div className='ai-scanner__actions'>
                                    <button type='button' onClick={() => setIsParamsOpen(false)}>
                                        {localize('Cancel')}
                                    </button>
                                    <button
                                        type='button'
                                        className='ai-scanner__launch'
                                        disabled={!is_valid}
                                        onClick={loadIntoBuilder}
                                    >
                                        {localize('Load into Bot Builder')}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </>
    );
});

export default AiScanner;
