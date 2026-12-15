import React from 'react';
import './configure.scss';

const Configure = () => (
    <section className='configure-page' aria-labelledby='configure-page-title'>
        <div className='configure-page__header'>
            <svg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
                <path d='M14 17H5' />
                <path d='M19 7h-9' />
                <circle cx='17' cy='17' r='3' />
                <circle cx='7' cy='7' r='3' />
            </svg>
            <h1 id='configure-page-title'>Configure</h1>
        </div>
        <p>Configure your VintelTool workspace and access your app settings.</p>
    </section>
);

export default Configure;
