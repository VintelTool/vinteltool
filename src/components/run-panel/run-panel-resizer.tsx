import { useSyncExternalStore } from 'react';

/**
 * Adjustable width for the right-hand Transactions drawer (desktop).
 * The width is kept in px, persisted in localStorage and mirrored to the --run-panel-width CSS variable
 * (1rem = 10px in this app) so the tab content can shrink/grow with it.
 */
const STORAGE_KEY = 'run_panel_width';
export const RUN_PANEL_DEFAULT_WIDTH = 366;
const MIN_WIDTH = 300;
const MAX_WIDTH = 640;

const listeners = new Set<() => void>();
const clamp = (value: number) => Math.min(Math.max(Math.round(value), MIN_WIDTH), Math.min(MAX_WIDTH, window.innerWidth * 0.6));

const readStored = () => {
    const stored = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(stored) && stored > 0 ? clamp(stored) : RUN_PANEL_DEFAULT_WIDTH;
};

let width = typeof window === 'undefined' ? RUN_PANEL_DEFAULT_WIDTH : readStored();

const applyCssVariable = () => document.documentElement.style.setProperty('--run-panel-width', `${width / 10}rem`);
if (typeof window !== 'undefined') applyCssVariable();

export const setRunPanelWidth = (next: number, persist = true) => {
    width = clamp(next);
    applyCssVariable();
    if (persist) localStorage.setItem(STORAGE_KEY, String(width));
    listeners.forEach(listener => listener());
};

export const useRunPanelWidth = () =>
    useSyncExternalStore(
        listener => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        () => width
    );

/** Drag handle on the left edge of the Transactions drawer. Double-click resets the width. */
const RunPanelResizer = () => {
    const panel_width = useRunPanelWidth();

    const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        event.preventDefault();
        const move = (e: PointerEvent) => setRunPanelWidth(window.innerWidth - e.clientX, false);
        const up = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            localStorage.setItem(STORAGE_KEY, String(width));
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
    };

    return (
        <div
            aria-label='Resize transactions panel'
            aria-orientation='vertical'
            aria-valuenow={panel_width}
            className='run-panel__resizer'
            onDoubleClick={() => setRunPanelWidth(RUN_PANEL_DEFAULT_WIDTH)}
            onPointerDown={onPointerDown}
            role='separator'
        />
    );
};

export default RunPanelResizer;
