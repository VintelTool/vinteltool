import React, { useEffect, useRef } from 'react';

declare global {
    interface Window {
        lucide?: {
            createIcons: (options?: { root?: Element }) => void;
        };
    }
}

export type LucideIconName =
    | 'house'
    | 'cog'
    | 'bot'
    | 'chart-line'
    | 'activity'
    | 'monitor-play'
    | 'candlestick-chart'
    | 'sparkles'
    | 'zap'
    | 'download'
    | 'upload'
    | 'cloud-upload'
    | 'workflow'
    | 'layers'
    | 'arrow-right'
    | 'hash';

type TProps = { height?: string; width?: string; className?: string };
type LucideIconProps = TProps & { name: LucideIconName };

export const LucideIcon = ({ name, height = '24px', width = '24px', className }: LucideIconProps) => {
    const icon_root = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        const render_icon = () => {
            const root = icon_root.current;
            if (!root || !window.lucide) return false;

            root.replaceChildren();
            const placeholder = document.createElement('i');
            placeholder.setAttribute('data-lucide', name);
            placeholder.setAttribute('height', height);
            placeholder.setAttribute('width', width);
            if (className) placeholder.setAttribute('class', className);
            root.appendChild(placeholder);

            window.lucide.createIcons({ root });
            return true;
        };

        if (render_icon()) return;

        window.addEventListener('lucide:ready', render_icon);
        return () => window.removeEventListener('lucide:ready', render_icon);
    }, [className, height, name, width]);

    return (
        <span
            ref={icon_root}
            aria-hidden='true'
            style={{ display: 'inline-flex', flexShrink: 0, height, lineHeight: 0, width }}
            dangerouslySetInnerHTML={{ __html: '' }}
        />
    );
};

export const DashboardIcon = (p: TProps) => <LucideIcon {...p} name='house' />;
export const BotBuilderIcon = (p: TProps) => <LucideIcon {...p} name='cog' />;
export const FreeBotsIcon = (p: TProps) => <LucideIcon {...p} name='bot' />;
export const MarketPilotIcon = (p: TProps) => <LucideIcon {...p} name='activity' />;
export const BulkTraderIcon = (p: TProps) => <LucideIcon {...p} name='layers' />;
export const ManualDigitTraderIcon = (p: TProps) => <LucideIcon {...p} name='hash' />;
export const QuickStrategyIcon = (p: TProps) => <LucideIcon {...p} name='zap' />;
export const ChartsIcon = (p: TProps) => <LucideIcon {...p} name='chart-line' />;
export const TradingViewIcon = (p: TProps) => <LucideIcon {...p} name='candlestick-chart' />;
export const TutorialsIcon = (p: TProps) => <LucideIcon {...p} name='monitor-play' />;
