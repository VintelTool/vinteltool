type TTabsTitle = {
    [key: string]: string | number;
};

type TDashboardTabIndex = {
    [key: string]: number;
};

export const tabs_title: TTabsTitle = Object.freeze({
    WORKSPACE: 'Workspace',
    CHART: 'Chart',
});

export const DBOT_TABS: TDashboardTabIndex = Object.freeze({
    CONFIGURE: 0,
    DASHBOARD: 1,
    BOT_BUILDER: 2,
    FREE_BOTS: 3,
    MARKETPILOT: 4,
    MANUAL_DIGIT_TRADER: 5,
    TRADING_VIEW: 6,
    CHART: 7,
    TUTORIAL: 8,
});

export const MAX_STRATEGIES = 10;

export const TAB_IDS = [
    'id-configure',
    'id-dbot-dashboard',
    'id-bot-builder',
    'id-free-bots',
    'id-marketpilot',
    'id-manual-digit-trader',
    'id-trading-view',
    'id-charts',
    'id-tutorials',
];

export const TAB_HASHES = [
    'configure',
    'dashboard',
    'bot_builder',
    'free_bots',
    'marketpilot',
    'manual_digit_trader',
    'trading_view',
    'chart',
    'tutorial',
] as const;

const ACTIVE_TAB_LAYOUT_VERSION_KEY = 'active_tab_layout_version';
const ACTIVE_TAB_LAYOUT_VERSION = 'configure-first-v1';
const MARKETPILOT_LAYOUT_VERSION = 'marketpilot-v1';
// Number of tabs before MarketPilot and Manual Digit Trader were added.
const PRE_CONFIGURE_TAB_COUNT = TAB_HASHES.length - 1;
const PRE_MARKETPILOT_TAB_COUNT = PRE_CONFIGURE_TAB_COUNT - 2;

export const migrateLegacyActiveTab = () => {
    const version = localStorage.getItem(ACTIVE_TAB_LAYOUT_VERSION_KEY);
    const raw_active_tab = localStorage.getItem('active_tab');
    const save = (index: number) => {
        localStorage.setItem(ACTIVE_TAB_LAYOUT_VERSION_KEY, ACTIVE_TAB_LAYOUT_VERSION);
        localStorage.setItem('active_tab', String(index));
        return index;
    };

    if (raw_active_tab === null) {
        localStorage.setItem(ACTIVE_TAB_LAYOUT_VERSION_KEY, ACTIVE_TAB_LAYOUT_VERSION);
        return DBOT_TABS.DASHBOARD;
    }

    const stored_index = Number(raw_active_tab);
    if (!Number.isInteger(stored_index) || stored_index < 0) return save(DBOT_TABS.DASHBOARD);
    if (version === ACTIVE_TAB_LAYOUT_VERSION) {
        return stored_index < TAB_HASHES.length ? stored_index : save(DBOT_TABS.DASHBOARD);
    }

    // The previous layout already had Dashboard first; Configure is inserted before it.
    if (version === 'manual-digit-trader-v1') return save(stored_index + 1);

    let migrated_index = stored_index + 1;
    if (version === MARKETPILOT_LAYOUT_VERSION) {
        if (stored_index >= TAB_HASHES.length - 2) return save(DBOT_TABS.DASHBOARD);
    } else {
        // Layout from before MarketPilot existed.
        if (stored_index >= PRE_MARKETPILOT_TAB_COUNT) return save(DBOT_TABS.DASHBOARD);
        if (migrated_index >= DBOT_TABS.MARKETPILOT) migrated_index += 1;
    }

    // Manual Digit Trader was added after MarketPilot in older layouts.
    if (version !== MARKETPILOT_LAYOUT_VERSION && migrated_index >= DBOT_TABS.MANUAL_DIGIT_TRADER) {
        migrated_index += 1;
    }
    return save(migrated_index);
};

export const DEBOUNCE_INTERVAL_TIME = 500;
