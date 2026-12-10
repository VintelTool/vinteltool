import React from 'react';

type TProps = { height?: string; width?: string; className?: string };

const Svg = ({ height = '24px', width = '24px', className, children }: TProps & { children: React.ReactNode }) => (
    <svg
        className={className}
        height={height}
        width={width}
        viewBox='0 0 24 24'
        fill='none'
        xmlns='http://www.w3.org/2000/svg'
        aria-hidden='true'
    >
        {children}
    </svg>
);

export const DashboardIcon = (p: TProps) => (
    <Svg {...p}>
        <rect x='3' y='3' width='8' height='8' rx='2' fill='#4C9AFF' />
        <rect x='13' y='3' width='8' height='5' rx='2' fill='#FF6B8A' />
        <rect x='13' y='10' width='8' height='11' rx='2' fill='#FFC53D' />
        <rect x='3' y='13' width='8' height='8' rx='2' fill='#3DD9A0' />
    </Svg>
);

export const BotBuilderIcon = (p: TProps) => (
    <Svg {...p}>
        <path d='M4 9h4V7a2 2 0 1 1 4 0v2h4v4h-2a2 2 0 1 0 0 4h2v3H4z' fill='#FF8A3D' />
        <path d='M16 9h4v4h-2a2 2 0 1 1 0 4h-2z' fill='#FFC53D' />
        <circle cx='10' cy='14' r='1.4' fill='#fff' />
    </Svg>
);

export const FreeBotsIcon = (p: TProps) => (
    <Svg {...p}>
        <rect x='4' y='8' width='16' height='12' rx='4' fill='#3DD9A0' />
        <rect x='11' y='3' width='2' height='5' rx='1' fill='#1FA97A' />
        <circle cx='12' cy='3' r='1.6' fill='#FF6B8A' />
        <circle cx='9' cy='13' r='1.8' fill='#fff' />
        <circle cx='15' cy='13' r='1.8' fill='#fff' />
        <rect x='9' y='16.2' width='6' height='1.6' rx='0.8' fill='#1FA97A' />
    </Svg>
);

export const ChartsIcon = (p: TProps) => (
    <Svg {...p}>
        <rect x='5' y='6' width='3' height='12' rx='1' fill='#A78BFA' />
        <rect x='10.5' y='3' width='3' height='15' rx='1' fill='#3DD9A0' />
        <rect x='16' y='8' width='3' height='11' rx='1' fill='#FF6B8A' />
        <rect x='3' y='20' width='18' height='1.6' rx='0.8' fill='#9CA3AF' />
    </Svg>
);

export const TradingViewIcon = (p: TProps) => (
    <Svg {...p}>
        <rect x='3' y='4' width='18' height='16' rx='3' fill='#22D3EE' />
        <path d='M6 15l4-4 3 3 5-6' stroke='#fff' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' />
        <circle cx='18' cy='8' r='1.6' fill='#FFC53D' />
    </Svg>
);

export const TutorialsIcon = (p: TProps) => (
    <Svg {...p}>
        <path d='M4 5a2 2 0 0 1 2-2h5v17H6a2 2 0 0 0-2 2z' fill='#FFC53D' />
        <path d='M20 5a2 2 0 0 0-2-2h-5v17h5a2 2 0 0 1 2 2z' fill='#FF8A3D' />
        <circle cx='12' cy='3.5' r='1.5' fill='#4C9AFF' />
    </Svg>
);
