import useDisplayCurrency from '@/hooks/useDisplayCurrency';
import Text from '../text';

type TCurrencyBadgeProps = {
    currency: string;
};

const CurrencyBadge = ({ currency }: TCurrencyBadgeProps) => {
    const { currency: displayCurrency } = useDisplayCurrency();
    return (
        <Text className='dc-currency-badge' color='colored-background' lineHeight='unset' size='xxxs' weight='bold'>
            {displayCurrency || currency}
        </Text>
    );
};

export default CurrencyBadge;