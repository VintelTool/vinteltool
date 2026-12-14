import { fireEvent, render, screen } from '@testing-library/react';
import useDisplayCurrency from '@/hooks/useDisplayCurrency';
import AccountSwitcher from '../account-switcher';

const mockCheckAndRegenerateWebSocket = jest.fn();
const mockLogout = jest.fn();

const mockAccountList = [
    { loginid: 'CR123', currency: 'USD', balance: 100, is_virtual: 0 },
    { loginid: 'VRTC456', currency: 'USD', balance: 9992.15, is_virtual: 1 },
];

jest.mock('@/hooks/useApiBase', () => ({
    useApiBase: jest.fn(() => ({ accountList: mockAccountList, activeLoginid: 'CR123' })),
}));

jest.mock('@/hooks/useStore', () => ({
    useStore: jest.fn(() => ({
        client: { checkAndRegenerateWebSocket: mockCheckAndRegenerateWebSocket },
        run_panel: { is_running: false },
    })),
}));

jest.mock('@/hooks/useLogout', () => ({ useLogout: jest.fn(() => mockLogout) }));

jest.mock('@/hooks/useDisplayCurrency', () => ({
    __esModule: true,
    KES_PER_USD: 129.2,
    default: jest.fn(() => ({ currency: 'USD', toggle: jest.fn(), rate: 129.2 })),
}));

jest.mock('@/external/bot-skeleton/services/api/api-base', () => ({ api_base: { is_running: false } }));

jest.mock('@deriv-com/translations', () => ({
    Localize: ({ i18n_default_text }: { i18n_default_text: string }) => <span>{i18n_default_text}</span>,
}));

jest.mock('@/components/shared', () => ({
    getCurrencyDisplayCode: (c: string) => c,
    getDecimalPlaces: () => 2,
}));

jest.mock('@/utils/account-helpers', () => ({
    isDemoAccount: (loginid: string) => loginid.startsWith('VR'),
}));

jest.mock('../account-flag', () => ({ __esModule: true, default: () => <i data-testid='flag' /> }));

jest.mock('../account-info-wrapper', () => ({
    __esModule: true,
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const mockActiveAccount = {
    loginid: 'CR123',
    currency: 'USD',
    balance: '100.00',
    isVirtual: false,
    is_virtual: 0,
    isActive: true,
    currencyLabel: 'USD',
    icon: null,
};

const open = () => fireEvent.click(screen.getByTestId('dt_acc_info'));

describe('AccountSwitcher', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        const { useApiBase } = require('@/hooks/useApiBase');
        useApiBase.mockReturnValue({ accountList: mockAccountList, activeLoginid: 'CR123' });
        const { useStore } = require('@/hooks/useStore');
        useStore.mockReturnValue({
            client: { checkAndRegenerateWebSocket: mockCheckAndRegenerateWebSocket },
            run_panel: { is_running: false },
        });
        (useDisplayCurrency as jest.Mock).mockReturnValue({ currency: 'USD', toggle: jest.fn(), rate: 129.2 });
        require('@/external/bot-skeleton/services/api/api-base').api_base.is_running = false;
    });

    it('returns null when activeAccount is not provided', () => {
        const { container } = render(<AccountSwitcher activeAccount={undefined} />);
        expect(container).toBeEmptyDOMElement();
    });

    it('shows the active account balance in the header', () => {
        render(<AccountSwitcher activeAccount={mockActiveAccount} />);
        expect(screen.getByTestId('dt_balance')).toHaveTextContent('100.00 USD');
    });

    it('prefers the live balance stream over the account list', () => {
        const { useStore } = require('@/hooks/useStore');
        useStore.mockReturnValue({
            client: {
                checkAndRegenerateWebSocket: mockCheckAndRegenerateWebSocket,
                all_accounts_balance: { accounts: { CR123: { balance: 250.5, currency: 'USD' } } },
            },
            run_panel: { is_running: false },
        });
        render(<AccountSwitcher activeAccount={mockActiveAccount} />);
        expect(screen.getByTestId('dt_balance')).toHaveTextContent('250.50 USD');
    });

    it('converts every balance to KES when the toggle is on KES', () => {
        (useDisplayCurrency as jest.Mock).mockReturnValue({ currency: 'KES', toggle: jest.fn(), rate: 129.2 });
        render(<AccountSwitcher activeAccount={mockActiveAccount} />);
        expect(screen.getByTestId('dt_balance')).toHaveTextContent('12,920.00 KES');
    });

    it('shows a skeleton, never "null", until a balance arrives', () => {
        const { useApiBase } = require('@/hooks/useApiBase');
        useApiBase.mockReturnValue({
            accountList: [{ loginid: 'CR123', currency: 'USD', is_virtual: 0 }],
            activeLoginid: 'CR123',
        });
        const { container } = render(
            <AccountSwitcher activeAccount={{ ...mockActiveAccount, balance: undefined as never }} />
        );
        expect(container.querySelector('.acc-sw__sk')).toBeInTheDocument();
        expect(screen.getByTestId('dt_balance')).not.toHaveTextContent('null');
    });

    it('opens the accounts card on click', () => {
        render(<AccountSwitcher activeAccount={mockActiveAccount} />);
        open();
        expect(screen.getByRole('dialog', { name: 'Accounts' })).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: 'Real' })).toHaveAttribute('aria-selected', 'true');
    });

    it('lists demo accounts on the Demo tab with their balance', () => {
        render(<AccountSwitcher activeAccount={mockActiveAccount} />);
        open();
        fireEvent.click(screen.getByRole('tab', { name: 'Demo' }));
        expect(screen.getByText('VRTC456')).toBeInTheDocument();
        expect(screen.getByText('9,992.15 USD')).toBeInTheDocument();
    });

    it('does not open while a bot is running', () => {
        const { useStore } = require('@/hooks/useStore');
        useStore.mockReturnValue({
            client: { checkAndRegenerateWebSocket: mockCheckAndRegenerateWebSocket },
            run_panel: { is_running: true },
        });
        render(<AccountSwitcher activeAccount={mockActiveAccount} />);
        open();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('does not open when api_base.is_running is true', () => {
        require('@/external/bot-skeleton/services/api/api-base').api_base.is_running = true;
        render(<AccountSwitcher activeAccount={mockActiveAccount} />);
        open();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('closes on scrim click and on Escape', () => {
        render(<AccountSwitcher activeAccount={mockActiveAccount} />);
        open();
        fireEvent.click(screen.getByTestId('dt_acc_scrim'));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        open();
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('switches account: sets active_loginid and regenerates the websocket', () => {
        const setItemSpy = jest.spyOn(Storage.prototype, 'setItem');
        render(<AccountSwitcher activeAccount={mockActiveAccount} />);
        open();
        fireEvent.click(screen.getByRole('tab', { name: 'Demo' }));
        fireEvent.click(screen.getByText('VRTC456').closest('button') as HTMLElement);
        expect(setItemSpy).toHaveBeenCalledWith('active_loginid', 'VRTC456');
        expect(mockCheckAndRegenerateWebSocket).toHaveBeenCalledTimes(1);
        setItemSpy.mockRestore();
    });

    it('does nothing when the already-active account is clicked', () => {
        render(<AccountSwitcher activeAccount={mockActiveAccount} />);
        open();
        fireEvent.click(screen.getByText('CR123').closest('button') as HTMLElement);
        expect(mockCheckAndRegenerateWebSocket).not.toHaveBeenCalled();
    });

    it('logs out from the card', () => {
        render(<AccountSwitcher activeAccount={mockActiveAccount} />);
        open();
        fireEvent.click(screen.getByText('Logout').closest('button') as HTMLElement);
        expect(mockLogout).toHaveBeenCalledTimes(1);
    });
});