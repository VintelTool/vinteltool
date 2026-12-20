// @ts-nocheck — vendored bot code with known upstream type gaps; see AGENTS.md
import React from 'react';
import clsx from 'clsx';
import { observer } from 'mobx-react-lite';
import { botName, buildBotXml, DEFAULT_SETTINGS } from '@/components/ai-scanner/scanner-core';
import { DBOT_TABS } from '@/constants/bot-contents';
import { api_base } from '@/external/bot-skeleton';
import { CONNECTION_STATUS } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';
import { useApiBase } from '@/hooks/useApiBase';
import { useStore } from '@/hooks/useStore';
import { localize } from '@deriv-com/translations';
import { getDigit, MARKETS } from '../manual-digit-trader/manual-digit-trader-data';
import './bulk-signals.scss';

const SCAN_TICKS = 100;
const MAX_SIGNALS = 5;
// Every signal is measured over the last 10, 15, 20 and 30 ticks; the last 20 count double.
const WINDOWS = [10, 15, 20, 30];
const WEIGHTS = [1, 1, 2, 1];

// Even/Odd, Over 1-5, Under 8-4 and Rise/Fall.
const DIGIT_CANDIDATES = [
    { family: 'evenodd', label: 'Even', side: 'a', theory: 0.5, type: 'DIGITEVEN', wins: d => d % 2 === 0 },
    { family: 'evenodd', label: 'Odd', side: 'b', theory: 0.5, type: 'DIGITODD', wins: d => d % 2 === 1 },
    ...[1, 2, 3, 4, 5].map(n => ({
        barrier: n,
        family: `over${n}`,
        label: `Over ${n}`,
        side: 'a',
        theory: (9 - n) / 10,
        type: 'DIGITOVER',
        wins: d => d > n,
    })),
    ...[8, 7, 6, 5, 4].map(n => ({
        barrier: n,
        family: `under${n}`,
        label: `Under ${n}`,
        side: 'b',
        theory: n / 10,
        type: 'DIGITUNDER',
        wins: d => d < n,
    })),
];
const RISE_FALL = [
    { family: 'risefall', label: 'Rise', side: 'a', theory: 0.5, type: 'DIGITEVEN' }, // type is swapped to CALL when loading
    { family: 'risefall', label: 'Fall', side: 'b', theory: 0.5, type: 'DIGITODD' }, // type is swapped to PUT when loading
];

// How many standard deviations the observed share is above what pure chance would give.
const zScore = (observed, expected, n) => (observed - expected) / Math.sqrt((expected * (1 - expected)) / n);
const weighted = (values, weights) => values.reduce((t, v, i) => t + v * weights[i], 0) / weights.reduce((a, b) => a + b, 0);

// Best candidate for one market, from the last 10, 15, 20 and 30 ticks.
const bestForMarket = ({ digits, prices }) => {
    if (digits.length < Math.max(...WINDOWS) || prices.length < Math.max(...WINDOWS) + 1) return null;
    const results = [];

    DIGIT_CANDIDATES.forEach(candidate => {
        const rates = WINDOWS.map(w => digits.slice(-w).filter(candidate.wins).length / w);
        const score = weighted(rates.map((rate, i) => zScore(rate, candidate.theory, WINDOWS[i])), WEIGHTS);
        results.push({ candidate, rates, score });
    });

    const rise_rates = WINDOWS.map(w => {
        const recent = prices.slice(-(w + 1));
        let rise = 0;
        let fall = 0;
        for (let i = 1; i < recent.length; i += 1) {
            if (recent[i] > recent[i - 1]) rise += 1;
            else if (recent[i] < recent[i - 1]) fall += 1;
        }
        return { fall, moves: rise + fall, rise };
    });
    if (rise_rates.every(r => r.moves > 0)) {
        RISE_FALL.forEach(candidate => {
            const key = candidate.label === 'Rise' ? 'rise' : 'fall';
            const rates = rise_rates.map(r => r[key] / r.moves);
            const score = weighted(rates.map((rate, i) => zScore(rate, 0.5, rise_rates[i].moves)), WEIGHTS);
            results.push({ candidate, rates, score });
        });
    }

    return results.sort((a, b) => b.score - a.score)[0];
};

// Every market competes with its best candidate; the strongest ones are ranked, live.
const buildSignals = store =>
    MARKETS.map(market => {
        const entry = store[market.symbol];
        const best = entry ? bestForMarket(entry) : null;
        if (!best || best.score <= 0) return null;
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

type TProps = { duration: number; stake: number };

const BulkSignals = observer(({ duration, stake }: TProps) => {
    const { dashboard, load_modal, blockly_store } = useStore();
    const { connectionStatus } = useApiBase();
    const [signals, setSignals] = React.useState([]);
    const [scanned, setScanned] = React.useState(0);
    const store = React.useRef({}).current; // symbol -> { digits, prices, decimals, last_epoch }

    // Scan all markets at once: history first, then every new tick.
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

    // The ranking is recalculated every second, so the strongest signal is always on top.
    React.useEffect(() => {
        const step = () => setSignals(buildSignals(store));
        step();
        const timer = setInterval(step, 1000);
        return () => clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Load: build the bot for this signal (market, trade type, prediction, stake, duration) and open it in Bot Builder.
    const load = signal => {
        const is_rise_fall = signal.candidate.family === 'risefall';
        const result = {
            candidate: signal.candidate,
            family: signal.candidate.family,
            name: signal.market.name,
            rate: signal.rates[3],
            recent_rate: signal.rates[2],
            score: signal.score,
            symbol: signal.market.symbol,
        };
        let xml = buildBotXml(result, { ...DEFAULT_SETTINGS, stake: stake >= 0.35 ? stake : DEFAULT_SETTINGS.stake });
        xml = xml.replace(/(<value name="DURATION"><shadow[^>]*><field name="NUM">)\d+/, `$1${duration || 1}`);
        if (is_rise_fall) {
            const purchase = signal.candidate.label === 'Rise' ? 'CALL' : 'PUT';
            xml = xml
                .replace('<field name="TRADETYPECAT_LIST">digits</field>', '<field name="TRADETYPECAT_LIST">callput</field>')
                .replace('<field name="TRADETYPE_LIST">evenodd</field>', '<field name="TRADETYPE_LIST">risefall</field>')
                .replace(/(<field name="PURCHASE_LIST">)DIGIT(?:EVEN|ODD)(<\/field>)/, `$1${purchase}$2`);
        }
        load_modal.setPendingFreeBot({ name: botName(result), xml });
        dashboard.setActiveTab(DBOT_TABS.BOT_BUILDER);
        if (!blockly_store.is_loading) void load_modal.loadPendingFreeBot();
    };

    return (
        <section className='bt__card bs'>
            <div className='bs__head'>
                <h3>{localize('AI Signals')}</h3>
            </div>
            {signals.length === 0 ? (
                <div className='bs__empty'>
                    {localize('Scanning markets...')} {scanned}/{MARKETS.length}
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
                                <span className='bs__bar'>
                                    <span style={{ width: `${signal.strength}%` }} />
                                </span>
                            </span>
                            <span className={clsx('bs__chip', signal.candidate.side === 'a' ? 'is-a' : 'is-b')}>
                                {signal.candidate.label}
                                <small>{signal.strength}%</small>
                            </span>
                            <button onClick={() => load(signal)} type='button'>
                                {localize('Load')}
                            </button>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
});

export default BulkSignals;