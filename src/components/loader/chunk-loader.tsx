import { useEffect, useState } from 'react';

export default function ChunkLoader({ message }: { message: string }) {
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        let currentProgress = 0;
        const interval = window.setInterval(() => {
            currentProgress = Math.min(90, currentProgress + (90 - currentProgress) * 0.04 + 0.2);
            setProgress(Math.floor(currentProgress));
        }, 120);

        return () => window.clearInterval(interval);
    }, []);

    return (
        <div className='app-root vt-loader'>
            <div className='vt-loader__glow vt-loader__glow--primary' aria-hidden='true' />
            <div className='vt-loader__glow vt-loader__glow--accent' aria-hidden='true' />
            <div className='vt-loader__card' role='status' aria-live='polite'>
                <div className='vt-loader__logo' aria-hidden='true'>
                    <span className='vt-loader__corner vt-loader__corner--top-left' />
                    <span className='vt-loader__corner vt-loader__corner--top-right' />
                    <span className='vt-loader__corner vt-loader__corner--bottom-left' />
                    <span className='vt-loader__corner vt-loader__corner--bottom-right' />
                    <span className='vt-loader__mark'>VT</span>
                </div>
                <h1 className='vt-loader__title'>Welcome to Vintel Tool</h1>
                <p className='vt-loader__tagline'>Automate your trades</p>
                <p className='vt-loader__message'>
                    {message}
                    <span className='vt-loader__dots' aria-hidden='true'>
                        <i />
                        <i />
                        <i />
                    </span>
                </p>
                <div
                    className='vt-loader__progress'
                    role='progressbar'
                    aria-label='Application loading'
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress}
                    aria-live='off'
                >
                    <div className='vt-loader__progress-fill' style={{ width: `${progress}%` }} />
                </div>
                <div className='vt-loader__percent' aria-hidden='true'>
                    {progress}%
                </div>
            </div>
        </div>
    );
}
