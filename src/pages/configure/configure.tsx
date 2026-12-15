import React from 'react';
import { Localize } from '@deriv-com/translations';
import type { TTabLayout } from './tab-layout';
import { resolveLayout } from './tab-layout';
import './configure.scss';

export type TConfigTab = { id: number; label: React.ReactNode; icon: React.ReactNode };
type TProps = {
    tabs: TConfigTab[];
    layout: TTabLayout;
    onSave: (layout: TTabLayout) => void;
};

const Configure = ({ tabs, layout, onSave }: TProps) => {
    const ids = tabs.map(tab => tab.id);
    const [order, setOrder] = React.useState<number[]>(() => resolveLayout(ids, layout).order);
    const [hidden, setHidden] = React.useState<number[]>(() => resolveLayout(ids, layout).hidden);
    const [draggedId, setDraggedId] = React.useState<number | null>(null);
    const [hasChanges, setHasChanges] = React.useState(false);
    const byId = new Map(tabs.map(tab => [tab.id, tab]));

    React.useEffect(() => {
        const next = resolveLayout(ids, layout);
        setOrder(next.order);
        setHidden(next.hidden);
        setHasChanges(false);
    }, [layout, tabs]);

    const moveTab = (fromId: number, toId: number) => {
        if (fromId === toId) return;
        setOrder(current => {
            const next = [...current];
            const from = next.indexOf(fromId);
            const to = next.indexOf(toId);
            if (from < 0 || to < 0) return current;
            next.splice(from, 1);
            next.splice(to, 0, fromId);
            return next;
        });
        setHasChanges(true);
    };

    const toggleVisibility = (id: number) => {
        setHidden(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
        setHasChanges(true);
    };

    const save = () => {
        onSave(resolveLayout(ids, { order, hidden }));
        setHasChanges(false);
    };

    const reset = () => {
        const defaults = resolveLayout(ids);
        setOrder(defaults.order);
        setHidden([]);
        setHasChanges(true);
    };

    return (
        <section className='configure' aria-labelledby='configure-title'>
            <header className='configure__header'>
                <div>
                    <h1 id='configure-title'><Localize i18n_default_text='Configure tabs' /></h1>
                    <p><Localize i18n_default_text='Drag tabs to rearrange your navigation. Choose which tabs are visible, then save your layout.' /></p>
                </div>
                <div className='configure__actions'>
                    <button type='button' className='configure__reset' onClick={reset}>
                        <Localize i18n_default_text='Reset' />
                    </button>
                    <button type='button' className='configure__save' onClick={save} disabled={!hasChanges}>
                        <Localize i18n_default_text='Save changes' />
                    </button>
                </div>
            </header>
            <ul className='configure__list'>
                {order.map((id, index) => {
                    const tab = byId.get(id);
                    if (!tab) return null;
                    const isHidden = hidden.includes(id);
                    return (
                        <li
                            className={`configure__row${draggedId === id ? ' configure__row--dragging' : ''}${isHidden ? ' configure__row--hidden' : ''}`}
                            key={id}
                            draggable
                            onDragStart={event => {
                                setDraggedId(id);
                                event.dataTransfer.effectAllowed = 'move';
                                event.dataTransfer.setData('text/plain', String(id));
                            }}
                            onDragOver={event => {
                                event.preventDefault();
                                event.dataTransfer.dropEffect = 'move';
                            }}
                            onDrop={event => {
                                event.preventDefault();
                                const sourceId = Number(event.dataTransfer.getData('text/plain')) || draggedId;
                                if (sourceId !== null) moveTab(sourceId, id);
                                setDraggedId(null);
                            }}
                            onDragEnd={() => setDraggedId(null)}
                        >
                            <span className='configure__handle' aria-label='Drag to reorder' title='Drag to reorder'>⠿</span>
                            <span className='configure__lead'>{tab.icon}</span>
                            <span className='configure__name'>{tab.label}</span>
                            <span className='configure__position'>{index + 1}</span>
                            <button
                                type='button'
                                className={`configure__visibility${isHidden ? ' configure__visibility--off' : ''}`}
                                aria-pressed={!isHidden}
                                onClick={() => toggleVisibility(id)}
                            >
                                {isHidden
                                    ? <><span aria-hidden='true'>◉</span> <Localize i18n_default_text='Hidden' /></>
                                    : <><span aria-hidden='true'>◉</span> <Localize i18n_default_text='Visible' /></>}
                            </button>
                        </li>
                    );
                })}
            </ul>
            <p className='configure__note'><Localize i18n_default_text='Your changes are applied to the main navigation only after you save.' /></p>
        </section>
    );
};

export default Configure;
