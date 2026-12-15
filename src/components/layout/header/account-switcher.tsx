import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { getCurrencyDisplayCode, getDecimalPlaces, isProduction } from '@/components/shared';
import brandConfig from '../../../../brand.config.json';
import { api_base } from '@/external/bot-skeleton/services/api/api-base';
import useDisplayCurrency, { convertDisplayAmount, getEffectiveDisplayCurrency } from '@/hooks/useDisplayCurrency';
import { useApiBase } from '@/hooks/useApiBase';
import { useLogout } from '@/hooks/useLogout';
import { useStore } from '@/hooks/useStore';
import { isDemoAccount } from '@/utils/account-helpers';
import { getAuthInfo } from '@/external/deriv-core/auth/storage';
import { Localize } from '@deriv-com/translations';
import { TAccountSwitcher } from './common/types';
import AccountFlag from './account-flag';
import AccountInfoWrapper from './account-info-wrapper';
import './account-switcher.scss';

type TTab = 'real' | 'demo';

// Long balances step down a size instead of overflowing (classes live in account-switcher.scss)
const fit = (text: string) =>
    text.length > 17 ? 'fit-xs' : text.length > 15 ? 'fit-sm' : text.length > 13 ? 'fit-md' : '';

const toNumber = (value: unknown): number | null => {
    if (typeof value === 'number' && !Number.isNaN(value)) return value;
    if (typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Number(value))) return Number(value);
    return null;
};

const AccountSwitcher = observer(({ activeAccount }: TAccountSwitcher) => {
    const [isOpen, setIsOpen] = useState(false);
    const [tab, setTab] = useState<TTab>('real');
    const { accountList, activeLoginid } = useApiBase();
    const { client, run_panel } = useStore() ?? {};
    const { currency: displayCurrency, rate } = useDisplayCurrency();
    const handleLogout = useLogout();
    const [isResettingDemo, setIsResettingDemo] = useState(false);
    const [resetMessage, setResetMessage] = useState('');

    const is_bot_running = run_panel?.is_running || api_base.is_running;
    const canOpen = !is_bot_running;

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIsOpen(false);
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isOpen]);

    // Balances are the only live data here: live balance stream first, then the account list, then the client balance
    const balanceFor = useCallback(
        (loginid: string, listBalance?: unknown): number | null =>
            toNumber(client?.all_accounts_balance?.accounts?.[loginid]?.balance) ??
            toNumber(listBalance) ??
            (loginid === activeLoginid ? toNumber(client?.balance) : null),
        [client?.all_accounts_balance, client?.balance, activeLoginid]
    );

    const formatMoney = useCallback(
        (amount: number | null, currency?: string): string | null => {
            if (amount === null || !currency) return null;
            const effectiveCurrency = getEffectiveDisplayCurrency(currency, displayCurrency);
            const converted = convertDisplayAmount(amount, currency, displayCurrency, rate);
            const decimals = getDecimalPlaces(effectiveCurrency);
            return `${converted.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })} ${getCurrencyDisplayCode(effectiveCurrency)}`;
        },
        [displayCurrency, rate]
    );

    const rows = useMemo(
        () =>
            (accountList ?? [])
                .map(account => ({
                    loginid: account.loginid,
                    currency: account.currency,
                    isVirtual: isDemoAccount(account.loginid),
                    isActive: account.loginid === activeLoginid,
                    amount: balanceFor(account.loginid, account.balance),
                }))
                .sort((a, b) => (a.isActive ? -1 : b.isActive ? 1 : 0)),
        [accountList, activeLoginid, balanceFor]
    );

    const select = useCallback(
        (loginid: string) => {
            localStorage.setItem('active_loginid', loginid);
            client?.checkAndRegenerateWebSocket();
            setIsOpen(false);
        },
        [client]
    );

    if (!activeAccount) return null;

    const headerText = formatMoney(balanceFor(activeAccount.loginid, activeAccount.balance), activeAccount.currency);
    const visibleRows = rows.filter(r => r.isVirtual === (tab === 'demo'));

    const toggle = () => {
        if (!canOpen) return;
        if (!isOpen) setTab(activeAccount.isVirtual ? 'demo' : 'real');
        setIsOpen(open => !open);
    };

    return (
        <div className='acc-sw'>
            <AccountInfoWrapper>
                <button
                    type='button'
                    data-testid='dt_acc_info'
                    id='dt_core_account-info_acc-info'
                    className={classNames('acc-sw__trigger', { 'acc-sw__trigger--disabled': !canOpen })}
                    aria-haspopup='dialog'
                    aria-expanded={isOpen}
                    onClick={toggle}
                >
                    <span className='acc-sw__icon'>
                        <AccountFlag currency={activeAccount.currency} isVirtual={activeAccount.isVirtual} />
                    </span>
                    <span className='acc-sw__balance-wrap'>
                        <span
                            data-testid='dt_balance'
                            className={classNames('acc-sw__balance', headerText ? fit(headerText) : '')}
                            title={headerText ?? undefined}
                        >
                            {headerText ?? <span className='acc-sw__sk' />}
                        </span>
                    </span>
                    {canOpen && (
                        <svg
                            className={classNames('acc-sw__chev', { 'acc-sw__chev--up': isOpen })}
                            width='18'
                            height='18'
                            viewBox='0 0 24 24'
                            fill='none'
                            stroke='currentColor'
                            strokeWidth='2.5'
                            strokeLinecap='round'
                            strokeLinejoin='round'
                        >
                            <path d='M6 9l6 6 6-6' />
                        </svg>
                    )}
                </button>
            </AccountInfoWrapper>
            {isOpen &&
                createPortal(
                    <>
                        <div className='acc-sw__scrim' data-testid='dt_acc_scrim' onClick={() => setIsOpen(false)} />
                        <section className='acc-sw__card' role='dialog' aria-label='Accounts'>
                            <div className='acc-sw__tabs' role='tablist'>
                                {(['real', 'demo'] as const).map(t => (
                                    <button
                                        key={t}
                                        type='button'
                                        role='tab'
                                        aria-selected={tab === t}
                                        className={classNames('acc-sw__tab', { 'acc-sw__tab--on': tab === t })}
                                        onClick={() => setTab(t)}
                                    >
                                        {t === 'real' ? (
                                            <Localize i18n_default_text='Real' />
                                        ) : (
                                            <Localize i18n_default_text='Demo' />
                                        )}
                                    </button>
                                ))}
                            </div>
                            <div className='acc-sw__body'>
                                <p className='acc-sw__section'>
                                    {tab === 'real' ? (
                                        <Localize i18n_default_text='Deriv accounts' />
                                    ) : (
                                        <Localize i18n_default_text='Deriv account' />
                                    )}
                                </p>
                                {visibleRows.map(row => {
                                    const text = formatMoney(row.amount, row.currency);
                                    return (
                                        <button
                                            key={row.loginid}
                                            type='button'
                                            className={classNames('acc-sw__row', { 'acc-sw__row--on': row.isActive })}
                                            aria-current={row.isActive || undefined}
                                            onClick={() => !row.isActive && select(row.loginid)}
                                        >
                                            <span className='acc-sw__icon acc-sw__icon--lg'>
                                                <AccountFlag currency={row.currency} isVirtual={row.isVirtual} />
                                            </span>
                                            <span className='acc-sw__meta'>
                                                <span className='acc-sw__name'>
                                                    {row.isVirtual ? (
                                                        <Localize i18n_default_text='Demo' />
                                                    ) : (
                                                        getCurrencyDisplayCode(row.currency ?? '')
                                                    )}
                                                </span>
                                                <span className='acc-sw__id'>{row.loginid}</span>
                                            </span>
                                            <span className={classNames('acc-sw__amount', text ? fit(text) : '')}>
                                                {text ?? <span className='acc-sw__sk' />}
                                            </span>
                                        </button>
                                    );
                                })}
                                {tab === 'demo' && (
                                    <>
                                        <button
                                            type='button'
                                            className='acc-sw__btn acc-sw__btn--block'
                                            disabled={isResettingDemo || !rows.some(row => row.isVirtual)}
                                            onClick={async () => {
                                                const demoAccount = rows.find(row => row.isVirtual && row.isActive) ?? rows.find(row => row.isVirtual);
                                                const accessToken = getAuthInfo()?.access_token || localStorage.getItem('session_token');
                                                if (!demoAccount || !accessToken) {
                                                    setResetMessage(!demoAccount ? 'No demo account is available to reset.' : 'Your Deriv session token is missing or expired. Please sign in again.');
                                                    return;
                                                }
                                                setIsResettingDemo(true);
                                                setResetMessage('');
                                                try {
                                                    const environment = isProduction() ? 'production' : 'staging';
                                                    const baseUrl = brandConfig.platform.derivws.url[environment];
                                                    const optionsDirectory = brandConfig.platform.derivws.directories.options;
                                                    const response = await fetch(
                                                        `${baseUrl}${optionsDirectory}accounts/${encodeURIComponent(demoAccount.loginid)}/reset-demo-balance`,
                                                        {
                                                            method: 'POST',
                                                            headers: { Authorization: `Bearer ${accessToken}` },
                                                        }
                                                    );
                                                    if (!response.ok) {
                                                        const detail = await response.text();
                                                        throw new Error(detail || `Request failed (${response.status})`);
                                                    }
                                                    client?.checkAndRegenerateWebSocket();
                                                    setResetMessage('Demo balance reset successfully.');
                                                } catch (error) {
                                                    setResetMessage(error instanceof Error ? error.message : 'Could not reset demo balance.');
                                                } finally {
                                                    setIsResettingDemo(false);
                                                }
                                            }}
                                        >
                                            {isResettingDemo ? 'Resetting…' : <Localize i18n_default_text='Reset demo balance' />}
                                        </button>
                                        {resetMessage && <p className='acc-sw__reset-message' role='status'>{resetMessage}</p>}
                                    </>
                                )}
                            </div>
                            <a href='#cfd' className='acc-sw__cfd' onClick={e => e.preventDefault()}>
                                <Localize i18n_default_text='Looking for CFD accounts? Go to Trader’s Hub' />
                            </a>
                            <div className='acc-sw__foot'>
                                {tab === 'real' && (
                                    <button type='button' className='acc-sw__btn'>
                                        <Localize i18n_default_text='Manage accounts' />
                                    </button>
                                )}
                                <button
                                    type='button'
                                    className='acc-sw__logout'
                                    onClick={() => {
                                        setIsOpen(false);
                                        handleLogout();
                                    }}
                                >
                                    <Localize i18n_default_text='Logout' />
                                    <svg
                                        width='20'
                                        height='20'
                                        viewBox='0 0 24 24'
                                        fill='none'
                                        stroke='currentColor'
                                        strokeWidth='2'
                                        strokeLinecap='round'
                                        strokeLinejoin='round'
                                    >
                                        <path d='M9 4H5a1 1 0 00-1 1v14a1 1 0 001 1h4M16 8l4 4-4 4M20 12H9' />
                                    </svg>
                                </button>
                            </div>
                        </section>
                    </>,
                    document.body
                )}
        </div>
    );
});

export default AccountSwitcher;