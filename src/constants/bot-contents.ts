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
    TRADING_VIEW: 4,
    CHART: 5,
    TUTORIAL: 6,
});

export const MAX_STRATEGIES = 10;

export const TAB_IDS = [
    'id-dbot-dashboard',
    'id-bot-builder',
    'id-free-bots',
    'id-marketpilot',
    'id-trading-view',
    'id-charts',
    'id-tutorials',
];

export const TAB_HASHES = [
    'dashboard',
    'bot_builder',
    'free_bots',
    'marketpilot',
    'trading_view',
    'chart',
    'tutorial',
] as const;

const ACTIVE_TAB_LAYOUT_VERSION_KEY = 'active_tab_layout_version';
const ACTIVE_TAB_LAYOUT_VERSION = 'marketpilot-v1';
const LEGACY_TAB_COUNT = TAB_HASHES.length - 1;

export const migrateLegacyActiveTab = () => {
    const has_migrated = localStorage.getItem(ACTIVE_TAB_LAYOUT_VERSION_KEY) === ACTIVE_TAB_LAYOUT_VERSION;
    const raw_active_tab = localStorage.getItem('active_tab');

    if (raw_active_tab === null) {
        localStorage.setItem(ACTIVE_TAB_LAYOUT_VERSION_KEY, ACTIVE_TAB_LAYOUT_VERSION);
        return 0;
    }

    if (has_migrated) {
        const active_tab = Number(raw_active_tab);
        return Number.isInteger(active_tab) && active_tab >= 0 && active_tab < TAB_HASHES.length ? active_tab : 0;
    }

    const legacy_index = Number(raw_active_tab);
    if (!Number.isInteger(legacy_index) || legacy_index < 0 || legacy_index >= LEGACY_TAB_COUNT) {
        localStorage.setItem(ACTIVE_TAB_LAYOUT_VERSION_KEY, ACTIVE_TAB_LAYOUT_VERSION);
        localStorage.setItem('active_tab', '0');
        return 0;
    }

    const migrated_index = legacy_index >= DBOT_TABS.MARKETPILOT ? legacy_index + 1 : legacy_index;

    localStorage.setItem(ACTIVE_TAB_LAYOUT_VERSION_KEY, ACTIVE_TAB_LAYOUT_VERSION);
    localStorage.setItem('active_tab', String(migrated_index));
    return migrated_index;
};

export const DEBOUNCE_INTERVAL_TIME = 500;
