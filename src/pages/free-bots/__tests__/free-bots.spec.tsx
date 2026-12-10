import { fireEvent, render, screen } from '@testing-library/react';
import { useStore } from '@/hooks/useStore';
import { DBOT_TABS } from '@/constants/bot-contents';
import { FREE_BOTS } from '../free-bots-data';
import FreeBots from '../free-bots';

jest.mock('mobx-react-lite', () => ({
    observer: (component: React.ComponentType) => component,
}));

jest.mock('@/hooks/useStore', () => ({
    useStore: jest.fn(),
}));

jest.mock('@/components/shared_ui/button', () => ({
    __esModule: true,
    default: ({ onClick, text }: { onClick: () => void; text: string }) => <button onClick={onClick}>{text}</button>,
}));

jest.mock('@/components/shared_ui/text', () => ({
    __esModule: true,
    default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock('@deriv-com/translations', () => ({
    localize: (text: string) => text,
}));

const mockUseStore = useStore as jest.Mock;

describe('FreeBots', () => {
    const setActiveTab = jest.fn();
    const setPendingFreeBot = jest.fn();
    const loadPendingFreeBot = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
        mockUseStore.mockReturnValue({
            dashboard: { setActiveTab },
            load_modal: { setPendingFreeBot, loadPendingFreeBot },
            blockly_store: { is_loading: false },
        });
    });

    it('queues the selected XML bot and starts loading it when Blockly is ready', () => {
        render(<FreeBots />);

        fireEvent.click(screen.getAllByRole('button', { name: 'Load' })[0]);

        expect(setPendingFreeBot).toHaveBeenCalledWith(FREE_BOTS[0]);
        expect(setActiveTab).toHaveBeenCalledWith(DBOT_TABS.BOT_BUILDER);
        expect(loadPendingFreeBot).toHaveBeenCalledTimes(1);
    });

    it('keeps the selected bot queued while Blockly is initializing', () => {
        mockUseStore.mockReturnValue({
            dashboard: { setActiveTab },
            load_modal: { setPendingFreeBot, loadPendingFreeBot },
            blockly_store: { is_loading: true },
        });
        render(<FreeBots />);

        fireEvent.click(screen.getAllByRole('button', { name: 'Load' })[0]);

        expect(setPendingFreeBot).toHaveBeenCalledWith(FREE_BOTS[0]);
        expect(loadPendingFreeBot).not.toHaveBeenCalled();
    });
});
