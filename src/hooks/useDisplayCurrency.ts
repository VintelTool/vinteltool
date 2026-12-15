import { useCallback, useSyncExternalStore } from 'react';

export type TDisplayCurrency = 'USD' | 'KES';

/** KES per 1 USD. Display-only conversion; never use for API trade amounts. */
export const KES_PER_USD = 129.2;

export const convertDisplayAmount = (
    amount: number,
    sourceCurrency: string,
    displayCurrency: TDisplayCurrency,
    rate = KES_PER_USD
): number => {
    const source = sourceCurrency.toUpperCase();
    if (source === displayCurrency) return amount;
    if (source === 'USD' && displayCurrency === 'KES') return amount * rate;
    if (source === 'KES' && displayCurrency === 'USD') return amount / rate;
    return amount;
};

export const getEffectiveDisplayCurrency = (sourceCurrency: string, displayCurrency: TDisplayCurrency): string =>
    ['USD', 'KES'].includes(sourceCurrency.toUpperCase()) ? displayCurrency : sourceCurrency.toUpperCase();

export const formatDisplayAmount = (
    amount: number,
    sourceCurrency: string,
    displayCurrency: TDisplayCurrency,
    rate = KES_PER_USD
): string => {
    const converted = convertDisplayAmount(amount, sourceCurrency, displayCurrency, rate);
    return converted.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const STORAGE_KEY = 'vintel_display_currency';
const listeners = new Set<() => void>();

const read = (): TDisplayCurrency => {
    try {
        return typeof window !== 'undefined' && window.localStorage.getItem(STORAGE_KEY) === 'KES' ? 'KES' : 'USD';
    } catch {
        return 'USD';
    }
};

let current: TDisplayCurrency = read();

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

const useDisplayCurrency = () => {
    const currency = useSyncExternalStore(subscribe, () => current, () => 'USD' as TDisplayCurrency);

    const toggle = useCallback(() => {
        current = current === 'USD' ? 'KES' : 'USD';
        try {
            window.localStorage.setItem(STORAGE_KEY, current);
        } catch {
            // Keep the selected display currency for this session.
        }
        listeners.forEach(listener => listener());
    }, []);

    return { currency, toggle, rate: KES_PER_USD };
};

export default useDisplayCurrency;