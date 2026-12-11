import { render } from '@testing-library/react';
import { LucideIcon } from '../vintel-tool-icons';

describe('LucideIcon', () => {
    afterEach(() => {
        delete window.lucide;
    });

    it('renders icons when the CDN library becomes available after React mounts', () => {
        const createIcons = jest.fn(({ root }: { root?: Element }) => {
            const placeholder = root?.querySelector('[data-lucide="sparkles"]');
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('data-lucide', 'sparkles');
            placeholder?.replaceWith(svg);
        });
        const { container } = render(<LucideIcon name='sparkles' width='32px' height='32px' />);

        window.lucide = { createIcons };
        window.dispatchEvent(new Event('lucide:ready'));

        expect(createIcons).toHaveBeenCalledTimes(1);
        expect(createIcons.mock.calls[0][0]).toEqual({ root: container.firstChild });
        expect(container.querySelector('svg')).toHaveAttribute('data-lucide', 'sparkles');
    });
});
