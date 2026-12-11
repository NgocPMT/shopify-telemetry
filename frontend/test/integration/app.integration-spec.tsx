import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App.tsx';
import { theme } from '../../src/theme/theme.ts';

describe('App shell integration', () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(async () => {
    vi.restoreAllMocks();
    await act(async () => {
      root?.unmount();
    });
    container?.remove();
    root = null;
    container = null;
  });

  it('mounts the dashboard shell into #root and navigates across routes', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ status: 'ok' }), { status: 200 }),
      ),
    );

    container = document.createElement('div');
    container.id = 'root';
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <StrictMode>
          <ThemeProvider theme={theme}>
            <MemoryRouter initialEntries={['/']}>
              <App />
            </MemoryRouter>
          </ThemeProvider>
        </StrictMode>,
      );
    });

    expect(
      screen.getByRole('heading', { name: 'Telemetry Overview' }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('API: Online')).toBeInTheDocument();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('link', { name: 'Orders' }));
    });
    expect(screen.getByRole('heading', { name: 'Orders' })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(
        screen.getByRole('link', { name: 'Low-Stock Inventory' }),
      );
    });
    expect(
      screen.getByRole('heading', { name: 'Low-Stock Inventory' }),
    ).toBeInTheDocument();
  });
});
