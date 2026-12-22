// @ts-nocheck — vendored bot code with known upstream type gaps; see AGENTS.md
import React from 'react';
import clsx from 'clsx';
import { api_base } from '@/external/bot-skeleton';
import { CONNECTION_STATUS } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';
import { useApiBase } from '@/hooks/useApiBase';
import { localize } from '@deriv-com/translations';
import { getDigit, MARKETS } from '../manual-digit-trader/manual-digit-trader-data';
import './bulk-signals.scss';

// Same depth as the digit circles: every market is scored on its last 1000 ticks.
const SCAN_TICKS = 1000;
const MAX_SIGNALS = 5;
// A signal is measured over the last 10, 15, 20 and 30 ticks; the last 20 count double.
const WINDOWS = [10, 15, 20, 30];
const WEIGHTS = [1, 1, 2, 1];
// A signal only shows when its combined score is at least this many standard deviations above chance
// AND every one of the four windows is above chance (the windows must agree).
const MIN_SCORE = 1.5;

// Even, Odd, Over 1-4, Under 5-8.
const CANDIDATES = [
    { family: 'evenodd', label: 'Even', side: 'a', theory: 0.5, type: 'DIGITEVEN', wins: d => d % 2 === 0 },
    { family: 'evenodd', label: 'Odd', side: 'b', theory: 0.5, type: 'DIGITODD', wins: d => d % 2 === 1 },
    ...[1, 2, 3, 4].map(n => ({
        barrier: n,
        family: `over${n}`,
        label: `Over ${n}`,
        side: 'a',
        theory: (9 - n) / 10,
        type: 'DIGITOVER',
        wins: d => d > n,
    })),
    ...[5, 6, 7, 8].map(n => ({
        barrier: n,
        family: `under${n}`,
        label: `Under ${n}`,
        side: 'b',
        theory: n / 10,
        type: 'DIGITUNDER',
        wins: d => d < n,
    })),
];

// How many standard deviations the observed share is above what pure chance would give.
const zScore = (observed, expected, n) => (observed - expected) / Math.sqrt((expected * (1 - expected)) / n);
const weighted = (values, weights) => values.reduce((t, v, i) => t + v * weights[i], 0) / weights.reduce((a, b) => a + b, 0);

// Score of one candidate at the end of `prefix` (prefix sums of its win flags), or null if not enough ticks.
const scoreAt = (prefix, end, theory) => {
    if (end < Math.max(...WINDOWS)) return null;
    const rates = WINDOWS.map(w => (prefix[end] - prefix[end - w]) / w);
    const score = weighted(rates.map((rate, i) => zScore(rate, theory, WINDOWS[i])), WEIGHTS);
    const aligned = rates.every(rate => rate > theory);
    return { aligned, rates, score };
};

// How often this same rule would have won the NEXT tick in this market's last 1000 ticks.
const backtest = (prefix, n, theory) => {
    let fired = 0;
    let won = 0;
    for (let end = Math.max(...WINDOWS); end < n; end += 1) {
        const s = scoreAt(prefix, end, theory);
        if (s && s.aligned && s.score >= MIN_SCORE) {
            fired += 1;
            won += prefix[end + 1] - prefix[end];
        }
    }
    return { fired, rate: fired ? won / fired : 0 };
};

// Best live candidate for one market (must be aligned and above MIN_SCORE), with its past accuracy.
const bestForMarket = ({ digits }) => {
    const n = digits.length;
    if (n < 100) return null;
    let best = null;
    CANDIDATES.forEach(candidate => {
        const prefix = [0];
        digits.forEach(d => prefix.push(prefix[prefix.length - 1] + (candidate.wins(d) ? 1 : 0)));
        const live = scoreAt(prefix, n, candidate.theory);
        if (!live || !live.aligned || live.score < MIN_SCORE) return;
        if (!best || live.score > best.score) best = { candidate, prefix, ...live };
    });
    if (!best) return null;
    const past = backtest(best.prefix, n, best.candidate.theory);
    return { accuracy: past.rate, candidate: best.candidate, fired: past.fired, rates: best.rates, score: best.score };
};

// Every market competes with its best candidate; the strongest ones are ranked, live.
const buildSignals = store =>
    MARKETS.map(market => {
        const entry = store[market.symbol];
        const best = entry ? bestForMarket(entry) : null;
        if (!best) return null;
        return {
            ...best,
            id: `${market.symbol}-${best.candidate.label}`,
            market,
            strength: Math.min(100, Math.round((best.score / 3) * 100)),
        };
    })
        .filter(Boolean)
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_SIGNALS);

const request = async payload => {
    const api = api_base.api;
    if (!api) throw new Error('Connecting to Deriv...');
    const response = await api.send(payload);
    if (response?.error) throw new Error(response.error.message || 'Deriv request failed.');
    return response;
};

type TProps = { onLoad: (signal: any) => void };

const BulkSignals = ({ onLoad }: TProps) => {
    const { connectionStatus } = useApiBase();
    const [signals, setSignals] = React.useState([]);
    const [scanned, setScanned] = React.useState(0);
    const [loading, setLoading] = React.useState('');
    const store = React.useRef({}).current; // symbol -> { digits, prices, decimals, last_epoch }

    // Scan all markets at once: 1000 ticks of history, then every new tick.
    React.useEffect(() => {
        const api = api_base.api;
        if (!api || connectionStatus !== CONNECTION_STATUS.OPENED) return undefined;
        let active = true;
        const sub_ids = [];
        setScanned(0);

        const subscription = api.onMessage().subscribe(({ data }) => {
            if (!active || data?.msg_type !== 'tick') return;
            const { epoch, pip_size, quote, symbol } = data.tick;
            const entry = store[symbol];
            if (!entry || epoch <= entry.last_epoch) return;
            entry.last_epoch = epoch;
            if (typeof pip_size === 'number') entry.decimals = pip_size;
            entry.prices.push(Number(quote));
            entry.digits.push(getDigit(Number(quote), entry.decimals));
            if (entry.digits.length > SCAN_TICKS) {
                entry.prices.shift();
                entry.digits.shift();
            }
        });

        MARKETS.forEach(({ symbol }) => {
            store[symbol] = { decimals: 2, digits: [], last_epoch: 0, prices: [] };
            request({ count: SCAN_TICKS, end: 'latest', style: 'ticks', subscribe: 1, ticks_history: symbol })
                .then(res => {
                    const id = res.subscription?.id;
                    if (!active) {
                        if (id) request({ forget: id }).catch(() => {});
                        return;
                    }
                    if (id) sub_ids.push(id);
                    const entry = store[symbol];
                    entry.decimals = typeof res.pip_size === 'number' ? res.pip_size : entry.decimals;
                    entry.prices = (res.history?.prices ?? []).map(Number).slice(-SCAN_TICKS);
                    entry.digits = entry.prices.map(p => getDigit(p, entry.decimals));
                    entry.last_epoch = Math.max(entry.last_epoch, Number((res.history?.times ?? []).slice(-1)[0]) || 0);
                    setScanned(n => n + 1);
                })
                .catch(() => {});
        });

        return () => {
            active = false;
            subscription.unsubscribe();
            sub_ids.forEach(id => request({ forget: id }).catch(() => {}));
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [connectionStatus]);

    // The ranking is recalculated twice a second, so the strongest signal is always on top.
    React.useEffect(() => {
        const step = () => setSignals(buildSignals(store));
        step();
        const timer = setInterval(step, 500);
        return () => clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Load: send the signal to the bot settings above (the page scrolls there).
    const load = signal => {
        setLoading(signal.id);
        onLoad(signal);
        setTimeout(() => setLoading(''), 800);
    };

    return (
        <section className='bt__card bs'>
            <div className='bs__head'>
                <h3>{localize('AI Signals')}</h3>
            </div>
            {signals.length === 0 ? (
                <div className='bs__empty'>
                    {scanned < MARKETS.length
                        ? `${localize('Scanning markets...')} ${scanned}/${MARKETS.length}`
                        : localize('Waiting for a strong signal...')}
                </div>
            ) : (
                <ol className='bs__list'>
                    {signals.map((signal, index) => (
                        <li className={clsx('bs__row', { 'is-top': index === 0 })} key={signal.id}>
                            <span className='bs__rank'>{index + 1}</span>
                            <span className='bs__market'>
                                <b>{signal.market.name}</b>
                                <span className='bs__rates'>
                                    {WINDOWS.map((w, i) => (
                                        <span key={w}>
                                            {w}: {Math.round(signal.rates[i] * 100)}%
                                        </span>
                                    ))}
                                </span>
                                <span className='bs__rates'>
                                    <span>
                                        {localize('Past accuracy')}:{' '}
                                        {signal.fired ? `${(signal.accuracy * 100).toFixed(1)}% (${signal.fired})` : '—'}
                                    </span>
                                    <span>
                                        {localize('Chance')}: {Math.round(signal.candidate.theory * 100)}%
                                    </span>
                                </span>
                                <span className='bs__bar'>
                                    <span style={{ width: `${signal.strength}%` }} />
                                </span>
                            </span>
                            <span className={clsx('bs__chip', signal.candidate.side === 'a' ? 'is-a' : 'is-b')}>
                                {signal.candidate.label}
                                <small>{signal.strength}%</small>
                            </span>
                            <button disabled={!!loading} onClick={() => load(signal)} type='button'>
                                {loading === signal.id ? localize('Loading...') : localize('Load')}
                            </button>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
};

export default BulkSignals;