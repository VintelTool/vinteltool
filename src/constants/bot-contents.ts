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
    BULK_TRADER: 5,
    MANUAL_DIGIT_TRADER: 6,
    TRADING_VIEW: 7,
    CHART: 8,
    TUTORIAL: 9,
});

export const MAX_STRATEGIES = 10;

export const TAB_IDS = [
    'id-configure',
    'id-dbot-dashboard',
    'id-bot-builder',
    'id-free-bots',
    'id-marketpilot',
    'id-bulk-trader',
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
    'bulk_trader',
    'manual_digit_trader',
    'trading_view',
    'chart',
    'tutorial',
] as const;

const ACTIVE_TAB_LAYOUT_VERSION_KEY = 'active_tab_layout_version';
const ACTIVE_TAB_LAYOUT_VERSION = 'bulk-trader-v1';
const MARKETPILOT_LAYOUT_VERSION = 'marketpilot-v1';
// Number of tabs before MarketPilot and Manual Digit Trader were added.
const PRE_CONFIGURE_TAB_COUNT = TAB_HASHES.length - 2;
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

    // Preserve the selected page for users upgrading from the previous tab layout.
    if (version === 'configure-first-v1') {
        return save(stored_index >= DBOT_TABS.BULK_TRADER ? stored_index + 1 : stored_index);
    }

    // The older layout had Dashboard first; Configure was then inserted before it.
    if (version === 'manual-digit-trader-v1') {
        const with_configure = stored_index + 1;
        return save(with_configure >= DBOT_TABS.BULK_TRADER ? with_configure + 1 : with_configure);
    }

    let migrated_index = stored_index + 1;
    if (version === MARKETPILOT_LAYOUT_VERSION) {
        if (stored_index >= PRE_CONFIGURE_TAB_COUNT - 1) return save(DBOT_TABS.DASHBOARD);
    } else {
        // Layout from before MarketPilot existed.
        if (stored_index >= PRE_MARKETPILOT_TAB_COUNT) return save(DBOT_TABS.DASHBOARD);
        if (migrated_index >= DBOT_TABS.MARKETPILOT) migrated_index += 1;
        if (migrated_index >= DBOT_TABS.BULK_TRADER) migrated_index += 1;
    }

    // Bulk Trader is inserted after MarketPilot in the current layout.
    if (version === MARKETPILOT_LAYOUT_VERSION && migrated_index >= DBOT_TABS.BULK_TRADER) {
        migrated_index += 1;
    }
    return save(migrated_index);
};

export const DEBOUNCE_INTERVAL_TIME = 500;
