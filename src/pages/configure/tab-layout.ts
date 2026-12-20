export type TTabLayout = { order: number[]; hidden: number[] };

export const TAB_LAYOUT_STORAGE_KEY = 'vinteltool_main_tab_layout';

export const resolveLayout = (tabIds: number[], saved?: Partial<TTabLayout> | null): TTabLayout => {
    const validIds = new Set(tabIds);
    const savedOrder = Array.isArray(saved?.order) ? saved.order : [];
    const order = [...savedOrder.filter((id, index) => validIds.has(id) && savedOrder.indexOf(id) === index)];
    tabIds.forEach(id => {
        if (!order.includes(id)) order.push(id);
    });
    const hidden = Array.isArray(saved?.hidden)
        ? [...new Set(saved.hidden.filter(id => validIds.has(id)))]
        : [];
    return { order, hidden };
};

export const loadTabLayout = (tabIds: number[]): TTabLayout => {
    try {
        const raw = window.localStorage.getItem(TAB_LAYOUT_STORAGE_KEY);
        const saved = raw ? JSON.parse(raw) : null;

        // Migrate saved layouts from before Bulk Trader was inserted at position 5.
        if (saved && Array.isArray(saved.order) && tabIds.includes(9) && !saved.order.includes(9)) {
            const shiftLegacyId = (id: number) => (id >= 5 ? id + 1 : id);
            const order = saved.order.map(shiftLegacyId);
            const marketPilotIndex = order.indexOf(4);
            order.splice(marketPilotIndex >= 0 ? marketPilotIndex + 1 : order.length, 0, 5);
            const hidden = Array.isArray(saved.hidden) ? saved.hidden.map(shiftLegacyId) : [];
            const migrated = resolveLayout(tabIds, { order, hidden });
            window.localStorage.setItem(TAB_LAYOUT_STORAGE_KEY, JSON.stringify(migrated));
            return migrated;
        }

        return resolveLayout(tabIds, saved);
    } catch {
        return resolveLayout(tabIds);
    }
};

export const saveTabLayout = (tabIds: number[], layout: TTabLayout): TTabLayout => {
    const normalized = resolveLayout(tabIds, layout);
    try {
        window.localStorage.setItem(TAB_LAYOUT_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
        // Keep the current session usable when browser storage is unavailable.
    }
    return normalized;
};
