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
    default: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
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

        fireEvent.click(screen.getAllByRole('button', { name: 'Load bot' })[0]);

        expect(setPendingFreeBot).toHaveBeenCalledWith(FREE_BOTS[0]);
        expect(setActiveTab).toHaveBeenCalledWith(DBOT_TABS.BOT_BUILDER);
        expect(loadPendingFreeBot).toHaveBeenCalledTimes(1);
    });

    it('shows the supplied Vintel bots first in the requested order', () => {
        render(<FreeBots />);

        const names = screen.getAllByRole('heading').map(heading => heading.textContent);

        expect(names.slice(0, 3)).toEqual([
            'Vintel Ov1-Even recovery',
            'Vintel Ov 1 Recovery Even - Recovery',
            'Vintel Ov 1 Recovery Even',
        ]);
    });

    it('bundles valid DBot XML with all required blocks for the supplied strategies', () => {
        const required_block_types = [
            'trade_definition',
            'trade_definition_tradeoptions',
            'before_purchase',
            'purchase',
            'after_purchase',
        ];

        FREE_BOTS.slice(0, 3).forEach(bot => {
            const xml = new DOMParser().parseFromString(bot.xml, 'application/xml');
            const block_types = Array.from(xml.getElementsByTagName('block'), block => block.getAttribute('type'));

            expect(xml.getElementsByTagName('parsererror')).toHaveLength(0);
            required_block_types.forEach(type => expect(block_types).toContain(type));
        });
    });

    it('does not show the Hot Digit Bot', () => {
        render(<FreeBots />);

        expect(screen.queryByText('Hot Digit Bot')).not.toBeInTheDocument();
    });

    it('shows the free-bot label on each card', () => {
        render(<FreeBots />);

        expect(screen.getAllByText('Free')).toHaveLength(FREE_BOTS.length);
    });

    it('keeps the selected bot queued while Blockly is initializing', () => {
        mockUseStore.mockReturnValue({
            dashboard: { setActiveTab },
            load_modal: { setPendingFreeBot, loadPendingFreeBot },
            blockly_store: { is_loading: true },
        });
        render(<FreeBots />);

        fireEvent.click(screen.getAllByRole('button', { name: 'Load bot' })[0]);

        expect(setPendingFreeBot).toHaveBeenCalledWith(FREE_BOTS[0]);
        expect(loadPendingFreeBot).not.toHaveBeenCalled();
    });
});
