import { useCallback, useState } from 'react';

type DisplayCurrency = 'USD' | 'KES';

const STORAGE_KEY = 'vintel_display_currency';

const useDisplayCurrency = () => {
    const [currency, setCurrency] = useState<DisplayCurrency>(() => {
        if (typeof window === 'undefined') return 'USD';
        return window.localStorage.getItem(STORAGE_KEY) === 'KES' ? 'KES' : 'USD';
    });

    const toggle = useCallback(() => {
        setCurrency(current => {
            const next: DisplayCurrency = current === 'USD' ? 'KES' : 'USD';
            window.localStorage.setItem(STORAGE_KEY, next);
            return next;
        });
    }, []);

    return { currency, toggle };
};

export default useDisplayCurrency;
