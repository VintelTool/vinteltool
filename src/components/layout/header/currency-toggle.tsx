import useDisplayCurrency from '@/hooks/useDisplayCurrency';
import './currency-toggle.scss';

/** Small USD | KES switch for the header. The thumb slides and every balance on the site converts. */
const CurrencyToggle = () => {
    const { currency, toggle } = useDisplayCurrency();
    const isKes = currency === 'KES';

    return (
        <button
            type='button'
            role='switch'
            aria-checked={isKes}
            aria-label={isKes ? 'Showing KES. Switch to USD' : 'Showing USD. Switch to KES'}
            className='acc-sw__cur'
            onClick={toggle}
        >
            <i className='acc-sw__cur-th' aria-hidden='true' />
            <span className='acc-sw__cur-usd'>USD</span>
            <span className='acc-sw__cur-kes'>KES</span>
        </button>
    );
};

export default CurrencyToggle;
