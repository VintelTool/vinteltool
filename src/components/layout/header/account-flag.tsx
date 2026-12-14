import { Suspense } from 'react';
import { CurrencyIcon } from '@/components/currency/currency-icon';

type TAccountFlag = { currency?: string; isVirtual?: boolean };

/** Use Deriv's official Quill-backed currency/account artwork for real and virtual accounts. */
const AccountFlag = ({ currency, isVirtual }: TAccountFlag) => (
    <Suspense fallback={null}>
        <CurrencyIcon currency={(currency || 'USD').toLowerCase()} isVirtual={Boolean(isVirtual)} />
    </Suspense>
);

export default AccountFlag;
