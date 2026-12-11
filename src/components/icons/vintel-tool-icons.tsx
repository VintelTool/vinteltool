import React from 'react';

type TProps = { height?: string; width?: string; className?: string };

const Svg = ({ height = '24px', width = '24px', className, children }: TProps & { children: React.ReactNode }) => (
    <svg
        className={className}
        height={height}
        width={width}
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
        xmlns='http://www.w3.org/2000/svg'
        aria-hidden='true'
    >
        {children}
    </svg>
);

export const DashboardIcon = (p: TProps) => (
    <Svg {...p}>
        <path d='M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8' />
        <path d='M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' />
    </Svg>
);

export const BotBuilderIcon = (p: TProps) => (
    <Svg {...p}>
        <path d='M11 10.27 7 3.34' />
        <path d='m11 13.73-4 6.93' />
        <path d='M12 22v-2' />
        <path d='M12 2v2' />
        <path d='M14 12h8' />
        <path d='m17 20.66-1-1.73' />
        <path d='m17 3.34-1 1.73' />
        <path d='M2 12h2' />
        <path d='m20.66 17-1.73-1' />
        <path d='m20.66 7-1.73 1' />
        <path d='m3.34 17 1.73-1' />
        <path d='m3.34 7 1.73 1' />
        <circle cx='12' cy='12' r='2' />
        <circle cx='12' cy='12' r='8' />
    </Svg>
);

export const FreeBotsIcon = (p: TProps) => (
    <Svg {...p}>
        <path d='M12 8V4H8' />
        <rect width='16' height='12' x='4' y='8' rx='2' />
        <path d='M2 14h2' />
        <path d='M20 14h2' />
        <path d='M15 13v2' />
        <path d='M9 13v2' />
    </Svg>
);

export const QuickStrategyIcon = (p: TProps) => (
    <Svg {...p}>
        <path d='M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.72 5.57A1 1 0 0 0 13.22 9H20a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.72-5.57A1 1 0 0 0 10.78 14z' />
    </Svg>
);

export const ChartsIcon = (p: TProps) => (
    <Svg {...p}>
        <path d='M3 3v16a2 2 0 0 0 2 2h16' />
        <path d='m19 9-5 5-4-4-3 3' />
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
        <path d='M15.033 9.44a.647.647 0 0 1 0 1.12l-4.065 2.352a.645.645 0 0 1-.968-.56V7.648a.645.645 0 0 1 .967-.56z' />
        <path d='M12 17v4' />
        <path d='M8 21h8' />
        <rect x='2' y='3' width='20' height='14' rx='2' />
    </Svg>
);
