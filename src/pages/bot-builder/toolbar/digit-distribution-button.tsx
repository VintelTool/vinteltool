import { localize } from '@deriv-com/translations';
import { DIGIT_DISTRIBUTION_TOGGLE } from '../digit-distribution';
import ToolbarIcon from './toolbar-icon';

// Three coloured bars, as in the Digit Distribution button on vinteltool.site.
const BarsIcon = () => (
    <svg width='22' height='22' viewBox='0 0 22 22' aria-hidden='true'>
        <rect x='2' y='9' width='5' height='11' rx='1.2' fill='#3b5bdb' />
        <rect x='9' y='4' width='5' height='16' rx='1.2' fill='#f59f00' />
        <rect x='16' y='11' width='5' height='9' rx='1.2' fill='#12b886' />
    </svg>
);

const DigitDistributionButton = () => (
    <ToolbarIcon
        popover_message={localize('Digit Distribution')}
        icon={
            <span
                className='toolbar__icon'
                id='db-toolbar__digit-distribution-button'
                onClick={() => window.dispatchEvent(new CustomEvent(DIGIT_DISTRIBUTION_TOGGLE))}
            >
                <BarsIcon />
            </span>
        }
    />
);

export default DigitDistributionButton;
