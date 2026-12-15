import React from 'react';
import { ITEMS, SOCIAL_LINKS } from '@/components/layout/header/social-links';
import { localize } from '@deriv-com/translations';

const BrandIcon = ({ name }: { name: string }) => {
    if (name === 'telegram') return <svg viewBox='0 0 24 24' aria-hidden='true'><path fill='currentColor' d='M22 2 18.6 21c-.25 1.34-.97 1.67-1.97 1.05l-5.45-4.02-2.63 2.53c-.29.29-.53.53-1.09.53l.39-5.55L17.96 6.9c.38-.34-.08-.53-.59-.19L6.68 13.4l-5.3-1.66c-1.15-.36-1.17-1.15.24-1.7L21 1.7c.95-.35 1.78.23 1 .3Z'/></svg>;
    if (name === 'tiktok') return <svg viewBox='0 0 24 24' aria-hidden='true'><path d='M15.5 3.1c.4 2.3 1.7 3.7 4 4v3.2a8.4 8.4 0 0 1-4-1.2v6.3a5.8 5.8 0 1 1-5.8-5.8c.4 0 .8 0 1.2.1v3.3a2.5 2.5 0 1 0 1.5 2.3V2.8h3.1v.3Z' fill='#25F4EE' transform='translate(-1 0)'/><path d='M15.5 3.1c.4 2.3 1.7 3.7 4 4v3.2a8.4 8.4 0 0 1-4-1.2v6.3a5.8 5.8 0 1 1-5.8-5.8c.4 0 .8 0 1.2.1v3.3a2.5 2.5 0 1 0 1.5 2.3V2.8h3.1v.3Z' fill='#FE2C55' transform='translate(1 0)'/><path d='M15.5 3.1c.4 2.3 1.7 3.7 4 4v3.2a8.4 8.4 0 0 1-4-1.2v6.3a5.8 5.8 0 1 1-5.8-5.8c.4 0 .8 0 1.2.1v3.3a2.5 2.5 0 1 0 1.5 2.3V2.8h3.1v.3Z' fill='#ffffff'/></svg>;
    if (name === 'group') return <svg viewBox='0 0 24 24' aria-hidden='true'><path fill='currentColor' d='M12 2a9.8 9.8 0 0 0-8.5 14.7L2 22l5.5-1.4A10 10 0 1 0 12 2Zm0 17.8a8 8 0 0 1-4.1-1.1l-.3-.2-3.2.8.9-3.1-.2-.3A8 8 0 1 1 12 19.8Zm4.4-6c-.2-.1-1.3-.7-1.5-.7s-.4-.1-.5.1-.6.7-.8.9-.3.2-.5.1a6.4 6.4 0 0 1-1.9-1.2 7.1 7.1 0 0 1-1.3-1.6c-.1-.2 0-.3.1-.4l.4-.5.2-.4c.1-.1 0-.3 0-.4l-.7-1.7c-.2-.4-.4-.4-.5-.4h-.5c-.2 0-.4.1-.6.3s-.8.8-.8 1.9.8 2.2.9 2.4a9 9 0 0 0 3.5 3.1c.5.2.9.4 1.2.5.5.2 1 .2 1.4.1.4-.1 1.3-.5 1.5-1s.2-.9.2-1-.1-.2-.3-.3Z'/></svg>;
    return <svg viewBox='0 0 24 24' aria-hidden='true'><path fill='currentColor' d='M12.04 2C6.52 2 2.04 6.48 2.04 12c0 1.76.46 3.42 1.27 4.86L2 22l5.28-1.38A9.94 9.94 0 0 0 12.04 22C17.56 22 22.04 17.52 22.04 12S17.56 2 12.04 2Zm0 18.2c-1.54 0-3.05-.42-4.36-1.22l-.31-.18-3.13.82.84-3.05-.2-.32A8.17 8.17 0 1 1 12.04 20.2Zm4.49-6.12c-.25-.13-1.48-.73-1.71-.81-.23-.08-.4-.13-.56.13-.17.25-.64.81-.78.98-.15.17-.29.19-.54.06-.25-.13-1.05-.39-2-.1.25-.23-.58-.64-.64-.88-.06-.23-.01-.36.12-.49.12-.12.25-.29.37-.44.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.12-.56-1.35-.77-1.85-.2-.49-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.09s.9 2.42 1.02 2.59c.13.17 1.77 2.7 4.29 3.79.6.26 1.07.42 1.43.54.6.19 1.14.16 1.57.1.48-.07 1.48-.61 1.69-1.19.21-.58.21-1.08.15-1.19-.06-.1-.23-.17-.48-.29Z'/></svg>;
};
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
                    <BrandIcon name={item.key} />
                </a>
            );
        })}
        </nav>
    </div>
);
export default SocialRow;