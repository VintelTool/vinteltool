import { useCallback, useSyncExternalStore } from 'react';

export type TDisplayCurrency = 'USD' | 'KES';

/** KES per 1 USD (mid-market). Update this one number to change every converted balance. */
export const KES_PER_USD = 129.2;

const STORAGE_KEY = 'vintel_display_currency';
const listeners = new Set<() => void>();

const read = (): TDisplayCurrency => {
    try {
        return typeof window !== 'undefined' && window.localStorage.getItem(STORAGE_KEY) === 'KES' ? 'KES' : 'USD';
    } catch {
        return 'USD';
    }
};

// One value shared by the whole app, so the header toggle and the account switcher always agree
let current: TDisplayCurrency = read();

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

const useDisplayCurrency = () => {
    const currency = useSyncExternalStore(
        subscribe,
        () => current,
        () => 'USD' as TDisplayCurrency
    );

    const toggle = useCallback(() => {
        current = current === 'USD' ? 'KES' : 'USD';
        try {
            window.localStorage.setItem(STORAGE_KEY, current);
        } catch {
            /* storage unavailable: the choice still holds for this session */
        }
        listeners.forEach(listener => listener());
    }, []);

    return { currency, toggle, rate: KES_PER_USD };
};

export default useDisplayCurrency;