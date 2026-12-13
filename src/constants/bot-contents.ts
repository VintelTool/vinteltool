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
    DASHBOARD: 0,
    BOT_BUILDER: 1,
    FREE_BOTS: 2,
    MARKETPILOT: 3,
    MANUAL_DIGIT_TRADER: 4,
    TRADING_VIEW: 5,
    CHART: 6,
    TUTORIAL: 7,
});

export const MAX_STRATEGIES = 10;

export const TAB_IDS = [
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
const ACTIVE_TAB_LAYOUT_VERSION = 'manual-digit-trader-v1';
const MARKETPILOT_LAYOUT_VERSION = 'marketpilot-v1';
// Number of tabs before MarketPilot and Manual Digit Trader were added.
const PRE_MARKETPILOT_TAB_COUNT = TAB_HASHES.length - 2;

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
        return 0;
    }

    const stored_index = Number(raw_active_tab);
    if (version === ACTIVE_TAB_LAYOUT_VERSION) {
        return Number.isInteger(stored_index) && stored_index >= 0 && stored_index < TAB_HASHES.length
            ? stored_index
            : 0;
    }
    if (!Number.isInteger(stored_index) || stored_index < 0) return save(0);

    let migrated_index = stored_index;
    if (version === MARKETPILOT_LAYOUT_VERSION) {
        if (stored_index >= TAB_HASHES.length - 1) return save(0);
    } else {
        // Layout from before MarketPilot existed.
        if (stored_index >= PRE_MARKETPILOT_TAB_COUNT) return save(0);
        if (migrated_index >= DBOT_TABS.MARKETPILOT) migrated_index += 1;
    }
    // Manual Digit Trader now sits right after MarketPilot.
    if (migrated_index >= DBOT_TABS.MANUAL_DIGIT_TRADER) migrated_index += 1;
    return save(migrated_index);
};

export const DEBOUNCE_INTERVAL_TIME = 500;
