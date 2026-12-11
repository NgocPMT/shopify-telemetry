import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App.tsx';
import { theme } from './theme/theme.ts';

function renderApp(initialEntry = '/') {
  vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
    Promise.resolve(
      new Response(JSON.stringify({ status: 'ok' }), { status: 200 }),
    ),
  );

  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <App />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('App routing', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the overview route at /', async () => {
    renderApp('/');
    expect(
      screen.getByRole('heading', { name: 'Telemetry Overview' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('API: Online')).toBeInTheDocument();
  });

  it('renders the orders route at /orders', async () => {
    renderApp('/orders');
    expect(screen.getByRole('heading', { name: 'Orders' })).toBeInTheDocument();
    expect(await screen.findByText('API: Online')).toBeInTheDocument();
  });

  it('renders the low-stock route at /low-stock', async () => {
    renderApp('/low-stock');
    expect(
      screen.getByRole('heading', { name: 'Low-Stock Inventory' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('API: Online')).toBeInTheDocument();
  });

  it('redirects unknown routes back to /', async () => {
    renderApp('/unknown-path');
    expect(
      screen.getByRole('heading', { name: 'Telemetry Overview' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('API: Online')).toBeInTheDocument();
  });
});
