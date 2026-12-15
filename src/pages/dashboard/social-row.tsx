import React from 'react';
import { ITEMS, SOCIAL_LINKS } from '@/components/layout/header/social-links';
import { localize } from '@deriv-com/translations';
const SocialRow = () => (
    <div className='dashboard-social__section'>
        <p className='dashboard-social__title'>{localize('Follow us on:')}</p>
        <nav className='dashboard-social' aria-label={localize('Community links')}>
        {ITEMS.map(item => {
            const href = SOCIAL_LINKS[item.key];
            return (
                <a key={item.key} className='dashboard-social__item' style={{ ['--c' as string]: item.color }}
                    href={href || undefined} target='_blank' rel='noopener noreferrer' aria-label={item.label}
                    aria-disabled={!href} onClick={e => { if (!href) e.preventDefault(); }}>
                    <svg width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'>
                        {item.paths.map(d => <path key={d} d={d} />)}
                    </svg>
                </a>
            );
        })}
        </nav>
    </div>
);
export default SocialRow;