import { render, screen } from '@testing-library/react';
import ChunkLoader from '../chunk-loader';

jest.mock('@deriv-com/ui', () => ({
    Loader: () => <span aria-hidden='true'>spinner</span>,
}));

describe('ChunkLoader', () => {
    it('shows the VintelTool branded loading screen and accessible progress', () => {
        render(<ChunkLoader message='Initializing DBot' />);

        expect(screen.getByRole('heading', { name: 'Welcome to Vintel Tool' })).toBeInTheDocument();
        expect(screen.getByText('Initializing DBot')).toBeInTheDocument();
        expect(screen.getByRole('progressbar', { name: 'Application loading' })).toHaveAttribute(
            'aria-valuenow',
            '0'
        );
    });
});
