import { Suspense } from 'react';
import { CurrencyIcon } from '@/components/currency/currency-icon';

type TAccountFlag = { currency?: string; isVirtual?: boolean };

/**
 * Round account icons. USD real accounts get the US flag, demo gets the demo mark.
 * Both are transparent vectors, so no light disc shows behind them in dark theme.
 * The parent (.acc-sw__icon) clips them to a circle.
 */
const AccountFlag = ({ currency, isVirtual }: TAccountFlag) => {
    if (isVirtual) {
        return (
            <svg viewBox='0 0 96 96' width='100%' height='100%' aria-hidden='true' style={{ display: 'block' }}>
                <rect width='96' height='96' fill='#85abaf' />
                <path
                    d='M34 26h16c14 0 24 9 24 22s-10 22-24 22H34z'
                    fill='none'
                    stroke='#fff'
                    strokeWidth='6'
                    strokeLinejoin='round'
                />
                <path d='M24 40h20M24 56h20' stroke='#fff' strokeWidth='6' strokeLinecap='round' />
            </svg>
        );
    }

    if (!currency || currency.toUpperCase() === 'USD') {
        return (
            <svg viewBox='0 0 96 96' width='100%' height='100%' aria-hidden='true' style={{ display: 'block' }}>
                <rect width='96' height='96' fill='#fff' />
                <rect y='0.00' width='96' height='7.48' fill='#d80027' />
                <rect y='14.77' width='96' height='7.48' fill='#d80027' />
                <rect y='29.54' width='96' height='7.48' fill='#d80027' />
                <rect y='44.31' width='96' height='7.48' fill='#d80027' />
                <rect y='59.08' width='96' height='7.48' fill='#d80027' />
                <rect y='73.85' width='96' height='7.48' fill='#d80027' />
                <rect y='88.62' width='96' height='7.48' fill='#d80027' />
                <rect width='48' height='51.7' fill='#0a3a9c' />
                <circle cx='6' cy='7' r='1.5' fill='#fff' />
                <circle cx='16' cy='7' r='1.5' fill='#fff' />
                <circle cx='26' cy='7' r='1.5' fill='#fff' />
                <circle cx='36' cy='7' r='1.5' fill='#fff' />
                <circle cx='11' cy='15' r='1.5' fill='#fff' />
                <circle cx='21' cy='15' r='1.5' fill='#fff' />
                <circle cx='31' cy='15' r='1.5' fill='#fff' />
                <circle cx='41' cy='15' r='1.5' fill='#fff' />
                <circle cx='6' cy='23' r='1.5' fill='#fff' />
                <circle cx='16' cy='23' r='1.5' fill='#fff' />
                <circle cx='26' cy='23' r='1.5' fill='#fff' />
                <circle cx='36' cy='23' r='1.5' fill='#fff' />
                <circle cx='11' cy='31' r='1.5' fill='#fff' />
                <circle cx='21' cy='31' r='1.5' fill='#fff' />
                <circle cx='31' cy='31' r='1.5' fill='#fff' />
                <circle cx='41' cy='31' r='1.5' fill='#fff' />
                <circle cx='6' cy='39' r='1.5' fill='#fff' />
                <circle cx='16' cy='39' r='1.5' fill='#fff' />
                <circle cx='26' cy='39' r='1.5' fill='#fff' />
                <circle cx='36' cy='39' r='1.5' fill='#fff' />
                <circle cx='11' cy='47' r='1.5' fill='#fff' />
                <circle cx='21' cy='47' r='1.5' fill='#fff' />
                <circle cx='31' cy='47' r='1.5' fill='#fff' />
                <circle cx='41' cy='47' r='1.5' fill='#fff' />
            </svg>
        );
    }

    return (
        <Suspense fallback={null}>
            <CurrencyIcon currency={currency.toLowerCase()} isVirtual={false} />
        </Suspense>
    );
};

export default AccountFlag;