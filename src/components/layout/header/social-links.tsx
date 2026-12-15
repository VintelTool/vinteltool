import { useState } from 'react';
import './social-links.scss';

// Tapping an icon opens its link in a new tab. TikTok is empty until you add the link.
export const SOCIAL_LINKS = {
    whatsapp: 'https://wa.me/254755622770',
    telegram: 'https://t.me/vinteltool',
    tiktok: '',
    group: 'https://chat.whatsapp.com/KZmxgCkV1qOLyU3fZIPt3X?s=cl&p=a&iam=2',
};

// Lucide shapes in brand colours (Lucide has no official brand logos)
export const ITEMS = [
    { key: 'whatsapp', label: 'WhatsApp', color: '#25D366', paths: ['M7.9 20A9 9 0 1 0 4 16.1L2 22Z'] },
    { key: 'telegram', label: 'Telegram', color: '#229ED9', paths: ['m22 2-7 20-4-9-9-4Z', 'M22 2 11 13'] },
    {
        key: 'tiktok',
        label: 'TikTok',
        color: 'currentColor',
        paths: ['M9 18V5l12-2v13', 'M3 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0', 'M15 16a3 3 0 1 0 6 0 3 3 0 1 0-6 0'],
    },
    {
        key: 'group',
        label: 'WhatsApp Group',
        color: '#128C7E',
        paths: [
            'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2',
            'M5 7a4 4 0 1 0 8 0 4 4 0 0 0-8 0',
            'M22 21v-2a4 4 0 0 0-3-3.87',
            'M16 3.13a4 4 0 0 1 0 7.75',
        ],
    },
] as const;

const SocialLinks = () => {
    const [open, setOpen] = useState(false);

    return (
        <div className='social'>
            <button type='button' className='social__trigger' aria-label='Chat with us' aria-expanded={open} onClick={() => setOpen(o => !o)}>
                <svg width='38' height='34' viewBox='0 0 38 34'>
                    <path d='M19 2C9.6 2 3 7.6 3 14.5c0 3.4 1.6 6.4 4.3 8.6L5.5 30l6.4-3.3c2 .6 4.2.9 7.1.9 9.4 0 16-5.6 16-12.6S28.4 2 19 2z' fill='#2d5be3' />
                    <circle cx='12' cy='15' r='2' fill='#fff' />
                    <circle cx='19' cy='15' r='2' fill='#fff' />
                    <circle cx='26' cy='15' r='2' fill='#fff' />
                </svg>
            </button>
            {open && (
                <>
                    <div className='social__scrim' onClick={() => setOpen(false)} />
                    <div className='social__pop' role='menu'>
                        {ITEMS.map(item => (
                            <a
                                key={item.key}
                                role='menuitem'
                                className={`social__item social__item--${item.key}`}
                                style={{ ['--c' as string]: item.color }}
                                href={SOCIAL_LINKS[item.key] || undefined}
                                target='_blank'
                                rel='noopener noreferrer'
                                onClick={e => {
                                    if (!SOCIAL_LINKS[item.key]) e.preventDefault();
                                    else setOpen(false);
                                }}
                            >
                                <span className='social__icon'>
                                    <svg width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'>
                                        {item.paths.map(d => (
                                            <path key={d} d={d} />
                                        ))}
                                    </svg>
                                </span>
                                {item.label}
                            </a>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};

export default SocialLinks;