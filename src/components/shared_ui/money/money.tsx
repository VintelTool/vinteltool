import React from 'react';
import { formatMoney } from '@/components/shared';
import useDisplayCurrency, { convertDisplayAmount, getEffectiveDisplayCurrency } from '@/hooks/useDisplayCurrency';

type TMoneyProps = {
    amount: number | string;
    className: string;
    currency: string;
    has_sign: boolean;
    should_format: boolean;
    show_currency: boolean;
};

const Money = ({
    amount = 0,
    className,
    currency = 'USD',
    has_sign,
    should_format = true,
    show_currency = false,
}: Partial<TMoneyProps>) => {
    const { currency: displayCurrency, rate } = useDisplayCurrency();
    const numericAmount = Number(amount);
    const convertedAmount = Number.isFinite(numericAmount)
        ? convertDisplayAmount(numericAmount, currency, displayCurrency, rate)
        : 0;
    const sign = numericAmount && (numericAmount < 0 || has_sign) ? (numericAmount > 0 ? '+' : '-') : '';
    const effectiveCurrency = getEffectiveDisplayCurrency(currency, displayCurrency);
    const value = has_sign || should_format ? Math.abs(convertedAmount) : convertedAmount;
    const finalAmount = should_format
        ? effectiveCurrency === currency.toUpperCase()
            ? formatMoney(currency, value, true, 0, 0)
            : value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : value;

    return (
        <React.Fragment>
            <span>{has_sign && sign}</span>
            <span data-testid='dt_span' className={className}>
                {finalAmount} {show_currency && effectiveCurrency}
            </span>
        </React.Fragment>
    );
};

export default React.memo(Money);