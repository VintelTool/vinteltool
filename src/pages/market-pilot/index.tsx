import { useEffect, useRef, useState } from 'react';
import { LucideIcon } from '@/components/icons/vintel-tool-icons';
import { useApiBase } from '@/hooks/useApiBase';
import { useStore } from '@/hooks/useStore';
import { isDemoAccount } from '@/utils/account-helpers';
import MarketPilotEngine from './market-pilot-engine';
import { MARKET_PILOT_STRATEGIES } from './market-pilot-strategies';
import type { TMarketPilotStrategy } from './market-pilot-strategies';
import './market-pilot.scss';

type TStats = {
    losses: number;
    net: number;
    runs: number;
    wins: number;
};

const INITIAL_STATS: TStats = { losses: 0, net: 0, runs: 0, wins: 0 };

const MarketPilot = () => {
    const { client, transactions } = useStore();
    const { activeLoginid, authData, isAuthorized } = useApiBase();
    const [strategy, setStrategy] = useState<TMarketPilotStrategy | null>(null);
    const [is_running, setIsRunning] = useState(false);
    const [is_busy, setIsBusy] = useState(false);
    const [status, setStatus] = useState('Choose a strategy to begin.');
    const [feed_count, setFeedCount] = useState(0);
    const [feed_warning, setFeedWarning] = useState('');
    const [limit_notice, setLimitNotice] = useState('');
    const [stats, setStats] = useState<TStats>(INITIAL_STATS);
    const [stake, setStake] = useState('1');
    const [take_profit, setTakeProfit] = useState('10');
    const [stop_loss, setStopLoss] = useState('30');
    const [multiplier, setMultiplier] = useState('2');
    const engine = useRef(new MarketPilotEngine());
    const mounted = useRef(false);
    const account_id_for_run = useRef('');
    const current_account_id = activeLoginid || authData?.loginid || '';

    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
            engine.current.stop();
        };
    }, []);

    useEffect(() => {
        if (is_busy && (!isAuthorized || current_account_id !== account_id_for_run.current)) {
            engine.current.stop();
            setStatus('Deriv account changed; stopping MarketPilot after the open contract settles.');
        }
    }, [current_account_id, isAuthorized, is_busy]);

    const currency = authData?.currency || client.currency || 'USD';
    const is_demo_account = authData?.is_virtual === 1 || isDemoAccount(current_account_id);
    const is_authenticated = isAuthorized && !!current_account_id;
    const win_rate = stats.runs ? ((stats.wins / stats.runs) * 100).toFixed(1) : '0.0';

    const startMarketPilot = async () => {
        if (!strategy) {
            setStatus('Choose a strategy first.');
            return;
        }
        if (!is_authenticated) {
            setStatus('Log in to Deriv before starting MarketPilot.');
            return;
        }

        const account_balance = Number(authData?.balance);
        const requested_stake = Number(stake);
        const requested_take_profit = Number(take_profit);
        const requested_stop_loss = Number(stop_loss);
        const requested_multiplier = Number(multiplier);

        if (!Number.isFinite(account_balance)) {
            setStatus('Deriv account balance is unavailable. Reconnect your account and try again.');
            return;
        }
        if (
            !Number.isFinite(requested_stake) ||
            requested_stake < 0.35 ||
            !Number.isFinite(requested_take_profit) ||
            requested_take_profit <= 0 ||
            !Number.isFinite(requested_stop_loss) ||
            requested_stop_loss <= 0 ||
            !Number.isFinite(requested_multiplier) ||
            requested_multiplier < 1
        ) {
            setStatus(
                'Check the trade settings: stake must be at least 0.35, limits must be positive, and multiplier must be at least 1.'
            );
            return;
        }
        if (requested_stake > account_balance) {
            setStatus(`Stake exceeds the available ${currency} balance.`);
            return;
        }

        if (
            !is_demo_account &&
            !window.confirm(
                'This is a REAL Deriv account. MarketPilot can place real trades and cause financial loss. Continue?'
            )
        ) {
            setStatus('Real-account trading was cancelled.');
            return;
        }

        account_id_for_run.current = current_account_id;
        setStats(INITIAL_STATS);
        setFeedCount(0);
        setFeedWarning('');
        setLimitNotice('');
        setIsBusy(true);
        setStatus('Connecting to your authenticated Deriv account...');

        try {
            await engine.current.start(
                {
                    account_id: current_account_id,
                    balance: account_balance,
                    currency,
                    multiplier: requested_multiplier,
                    stop_loss: requested_stop_loss,
                    stake: requested_stake,
                    strategy,
                    take_profit: requested_take_profit,
                },
                {
                    onContract: contract => {
                        if (client.loginid !== current_account_id) {
                            engine.current.stop();
                            setStatus('Active account changed; MarketPilot has stopped.');
                            return;
                        }
                        transactions.pushTransaction(contract);
                    },
                    onFeedsReady: (available, total, failed) => {
                        if (!mounted.current) return;
                        setFeedCount(available);
                        setFeedWarning(
                            failed.length
                                ? `${failed.length} markets unavailable. First error: ${failed[0]}`
                                : ''
                        );
                        const message = `Connected to ${available} of ${total} supported markets.`;
                        setStatus(failed.length ? `${message} ${failed[0]}` : message);
                    },
                    onRunningChange: running => {
                        if (mounted.current) setIsRunning(running);
                    },
                    onStatus: message => {
                        if (!mounted.current) return;
                        setStatus(message);
                        if (message.startsWith('🎉 Congratulations') || message.startsWith('⚠️ Stop loss')) {
                            setLimitNotice(message);
                        }
                    },
                    onTrade: profit => {
                        if (!mounted.current) return;
                        setStats(previous => {
                            const is_win = profit > 0;
                            return {
                                losses: previous.losses + Number(!is_win),
                                net: previous.net + profit,
                                runs: previous.runs + 1,
                                wins: previous.wins + Number(is_win),
                            };
                        });
                    },
                }
            );
            if (mounted.current) {
                setStatus(previous => (previous.includes('limit reached') ? previous : 'MarketPilot stopped.'));
            }
        } catch (error) {
            if (mounted.current) {
                setStatus(
                    error instanceof Error ? error.message : 'MarketPilot stopped because of a Deriv API error.'
                );
            }
        } finally {
            account_id_for_run.current = '';
            if (mounted.current) {
                setIsRunning(false);
                setIsBusy(false);
            }
        }
    };

    const stopMarketPilot = () => {
        engine.current.stop();
        setStatus('Stopping after the open contract settles...');
    };

    return (
        <main className='market-pilot' aria-label='MarketPilot automated trading'>
            {!is_authenticated && (
                <p className='market-pilot__notice' role='status'>
                    Log in to the Deriv account in the app to enable live market data and trading.
                </p>
            )}

            {!strategy ? (
                <section className='market-pilot__strategies' aria-label='Choose a MarketPilot strategy'>
                    {MARKET_PILOT_STRATEGIES.map(item => (
                        <article className='market-pilot__strategy' key={item.id}>
                            <span className='market-pilot__eyebrow'>
                                STRATEGY {String(item.id).padStart(2, '0')}
                            </span>
                            <h2>{item.name}</h2>
                            <p>{item.description}</p>
                            <footer>
                                <span>{item.meta}</span>
                                <button type='button' onClick={() => setStrategy(item)}>
                                    Configure <LucideIcon name='activity' height='16px' width='16px' />
                                </button>
                            </footer>
                        </article>
                    ))}
                </section>
            ) : (
                <>
                    <div className='market-pilot__top-actions'>
                        <button
                            className='market-pilot__change'
                            disabled={is_busy}
                            onClick={() => setStrategy(null)}
                            type='button'
                        >
                            <LucideIcon name='arrow-left' height='18px' width='18px' />
                            Change strategy
                        </button>
                    </div>
                    <section className='market-pilot__workspace'>
                    <div className='market-pilot__column'>
                        <article className='market-pilot__card'>
                            <div className='market-pilot__section-title'>
                                <strong>Trade parameters</strong>
                                <span>Set before starting</span>
                            </div>
                            <div className='market-pilot__fields'>
                                <label>
                                    Stake ({currency})
                                    <input
                                        disabled={is_busy}
                                        inputMode='decimal'
                                        min='0.35'
                                        onChange={event => setStake(event.target.value)}
                                        step='0.01'
                                        type='number'
                                        value={stake}
                                    />
                                </label>
                                <label>
                                    Take profit ({currency})
                                    <input
                                        disabled={is_busy}
                                        inputMode='decimal'
                                        min='0.01'
                                        onChange={event => setTakeProfit(event.target.value)}
                                        step='0.01'
                                        type='number'
                                        value={take_profit}
                                    />
                                </label>
                                <label>
                                    Stop loss ({currency})
                                    <input
                                        disabled={is_busy}
                                        inputMode='decimal'
                                        min='0.01'
                                        onChange={event => setStopLoss(event.target.value)}
                                        step='0.01'
                                        type='number'
                                        value={stop_loss}
                                    />
                                </label>
                                <label>
                                    Recovery multiplier
                                    <input
                                        disabled={is_busy}
                                        inputMode='decimal'
                                        min='1'
                                        onChange={event => setMultiplier(event.target.value)}
                                        step='0.1'
                                        type='number'
                                        value={multiplier}
                                    />
                                </label>
                            </div>
                        </article>

                        <article className='market-pilot__card market-pilot__execution'>
                            <div className='market-pilot__section-title'>
                                <strong>Execution status</strong>
                                <span
                                    className={`market-pilot__badge ${
                                        status.toLowerCase().includes('error') || status.toLowerCase().includes('stopped')
                                            ? 'market-pilot__badge--error'
                                            : ''
                                    }`}
                                >
                                    {is_running ? 'RUNNING' : is_busy ? 'CONNECTING' : 'READY'}
                                </span>
                            </div>
                            <p>{status}</p>
                            <small>{feed_count} live market feeds connected</small>
                            {feed_warning && <small className='market-pilot__warning'>{feed_warning}</small>}
                        </article>

                        <button
                            className={`market-pilot__run ${is_running ? 'market-pilot__run--stop' : ''}`}
                            disabled={!is_running && (is_busy || !is_authenticated)}
                            onClick={is_running || is_busy ? stopMarketPilot : startMarketPilot}
                            type='button'
                        >
                            <LucideIcon
                                name={is_running || is_busy ? 'activity' : 'zap'}
                                height='18px'
                                width='18px'
                            />
                            {is_running ? 'Stop MarketPilot' : is_busy ? 'Cancel startup' : 'Start MarketPilot'}
                        </button>

                    </div>

                    <div className='market-pilot__column'>
                        <article className='market-pilot__card market-pilot__brand-card' aria-live='polite'>
                            <strong>Vinteltool</strong>
                            {limit_notice && <p>{limit_notice}</p>}
                        </article>
                        <article className='market-pilot__card market-pilot__profit'>
                            <span>Net Profit</span>
                            <strong className={stats.net > 0 ? 'is-positive' : stats.net < 0 ? 'is-negative' : ''}>
                                {stats.net > 0 ? '+' : ''}
                                {stats.net.toFixed(2)} {currency}
                            </strong>
                        </article>
                        <article className='market-pilot__card market-pilot__stats'>
                            <div>
                                <small>TOTAL RUNS</small>
                                <strong>{stats.runs}</strong>
                            </div>
                            <div>
                                <small>WINS</small>
                                <strong>{stats.wins}</strong>
                            </div>
                            <div>
                                <small>LOSSES</small>
                                <strong>{stats.losses}</strong>
                            </div>
                            <div>
                                <small>WIN RATE</small>
                                <strong>{win_rate}%</strong>
                            </div>
                        </article>
                        <article className='market-pilot__card market-pilot__risk'>
                            <LucideIcon name='activity' height='18px' width='18px' />
                            <span>
                                <strong>Risk disclaimer:</strong> Trading involves risk. Recovery staking can lose
                                quickly; digit outcomes are random and no strategy guarantees profit. Transactions
                                appear in the right-side transaction drawer.
                            </span>
                        </article>
                    </div>
                    </section>
                </>
            )}

            {!strategy && (
                <p className='market-pilot__status' role='status' aria-live='polite'>
                    {status}
                </p>
            )}
        </main>
    );
};

export default MarketPilot;
