import React, { useEffect, useState } from 'react';
import { localize } from '@deriv-com/translations';
const getIdeas = () => [
    localize('🌱 Start on a demo account. Learn before you earn.'),
    localize('🛡️ Risk only 1–2% of your balance per trade.'),
    localize('🎯 Always set a stop loss before you enter.'),
    localize("📈 Trade with the trend. Don't fight the bigger move."),
    localize('⚖️ Aim for at least 1:2 risk to reward.'),
    localize('📓 Keep a journal. Your data shows your edge.'),
    localize('🧭 Use the higher timeframe for bias, the lower for entry.'),
    localize('🔗 Correlated pairs stack risk. Watch your total exposure.'),
    localize('📊 Size by volatility, not by feeling.'),
    localize('💧 Price hunts liquidity. Mark the highs and lows others see.'),
    localize('🧠 Pros protect capital first and chase profit second.'),
];
const FADE_MS = 700;
export const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return localize('Good morning');
    if (hour >= 12 && hour < 17) return localize('Good afternoon');
    return localize('Good evening');
};
const TradingIdeas = () => {
    const [index, setIndex] = useState(0);
    const [visible, setVisible] = useState(false);
    const ideas = getIdeas();
    const text = ideas[index % ideas.length];
    useEffect(() => {
        setVisible(true);
        const hold = Math.max(4500, 2200 + text.length * 55);
        const hide = window.setTimeout(() => setVisible(false), hold);
        const next = window.setTimeout(() => setIndex(i => (i + 1) % ideas.length), hold + FADE_MS);
        return () => { window.clearTimeout(hide); window.clearTimeout(next); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [index]);
    return (
        <div className='trading-ideas' aria-live='polite'>
            <p className={`trading-ideas__text${visible ? ' trading-ideas__text--show' : ''}`}>
                {'\u201C'}{text}{'\u201D'}
            </p>
        </div>
    );
};
export default TradingIdeas;