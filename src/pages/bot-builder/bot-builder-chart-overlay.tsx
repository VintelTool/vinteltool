import { observer } from 'mobx-react-lite';
import { useStore } from '@/hooks/useStore';
import ChartWrapper from '@/pages/chart/chart-wrapper';
import TradingViewComponent from '@/components/trading-view-chart/trading-view';
import './bot-builder-chart-overlay.scss';

const BotBuilderChartOverlay = observer(() => {
    const { dashboard } = useStore();
    const { bot_builder_overlay, setBotBuilderOverlay } = dashboard;

    if (!bot_builder_overlay) return null;

    const title = bot_builder_overlay === 'charts' ? 'Charts' : 'Trading View';

    return (
        <div className='bot-builder-chart-overlay' role='dialog' aria-modal='true' aria-label={title}>
            <div className='bot-builder-chart-overlay__header'>
                <span>{title}</span>
                <button
                    type='button'
                    className='bot-builder-chart-overlay__close'
                    aria-label='Close'
                    onClick={() => setBotBuilderOverlay(null)}
                >
                    ×
                </button>
            </div>
            <div className='bot-builder-chart-overlay__content'>
                {bot_builder_overlay === 'charts' ? (
                    <ChartWrapper show_digits_stats={false} />
                ) : (
                    <TradingViewComponent />
                )}
            </div>
        </div>
    );
});

export default BotBuilderChartOverlay;
