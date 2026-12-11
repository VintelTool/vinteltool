import { DBOT_TABS, migrateLegacyActiveTab, TAB_HASHES } from '../bot-contents';

describe('main tab layout', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('places MarketPilot between Free Bots and Trading View', () => {
        expect(DBOT_TABS.MARKETPILOT).toBe(DBOT_TABS.FREE_BOTS + 1);
        expect(TAB_HASHES[DBOT_TABS.MARKETPILOT]).toBe('marketpilot');
        expect(TAB_HASHES[DBOT_TABS.TRADING_VIEW]).toBe('trading_view');
    });

    it('migrates saved tabs after the insertion only once', () => {
        localStorage.setItem('active_tab', String(DBOT_TABS.FREE_BOTS + 1));

        expect(migrateLegacyActiveTab()).toBe(DBOT_TABS.TRADING_VIEW);
        expect(localStorage.getItem('active_tab')).toBe(String(DBOT_TABS.TRADING_VIEW));
        expect(migrateLegacyActiveTab()).toBe(DBOT_TABS.TRADING_VIEW);
    });

    it('keeps saved Charts and Tutorials on their corresponding tabs', () => {
        localStorage.setItem('active_tab', '5');

        expect(migrateLegacyActiveTab()).toBe(DBOT_TABS.TUTORIAL);
        expect(localStorage.getItem('active_tab')).toBe(String(DBOT_TABS.TUTORIAL));
    });
});
