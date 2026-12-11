import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { PipelineHealthResponseDto } from '../../api/telemetry.ts';
import { theme } from '../../theme/theme.ts';
import { PipelineHealthCard } from './PipelineHealthCard.tsx';

const SAMPLE_PIPELINE: PipelineHealthResponseDto = {
  failedLimit: 5,
  webhookCounts: { queued: 2, processed: 45, failed: 1 },
  recentFailures: [
    {
      id: 'fail-1',
      webhookId: 'wh-123',
      topic: 'orders/updated',
      errorMessage: 'Transient timeout',
      receivedAt: '2026-12-10T10:15:00.000Z',
      triggeredAt: '2026-12-10T10:15:02.000Z',
    },
  ],
  latestReconciliation: {
    id: 'rec-1',
    reportDate: '2026-12-10',
    ordersChecked: 120,
    ordersBackfilled: 2,
    grossTotalAmount: '9500.00',
    netRevenueAmount: '9100.00',
    s3ReportKey: 'reconcile/2026-12-10.json',
    status: 'COMPLETED',
    createdAt: '2026-12-10T23:55:00.000Z',
  },
};

describe('PipelineHealthCard', () => {
  it('renders webhook counts, reconciliation summary, recent failures, and feed links', () => {
    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter>
          <PipelineHealthCard
            pipeline={SAMPLE_PIPELINE}
            currency="USD"
            loading={false}
          />
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(screen.getByText('Webhook Pipeline')).toBeInTheDocument();
    expect(screen.getByText('Queued: 2')).toBeInTheDocument();
    expect(screen.getByText('Processed: 45')).toBeInTheDocument();
    expect(screen.getByText('Failed: 1')).toBeInTheDocument();
    expect(
      screen.getByText('Reconciliation & Recent Failures'),
    ).toBeInTheDocument();
    expect(screen.getByText('COMPLETED')).toBeInTheDocument();
    expect(screen.getByText('orders/updated')).toBeInTheDocument();
    expect(screen.getByText('Transient timeout')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View Orders' })).toHaveAttribute(
      'href',
      '/orders',
    );
    expect(
      screen.getByRole('link', { name: 'View Low-Stock' }),
    ).toHaveAttribute('href', '/low-stock');
  });

  it('renders clean empty states when no failures or reconciliation exist', () => {
    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter>
          <PipelineHealthCard
            pipeline={{
              failedLimit: 5,
              webhookCounts: { queued: 0, processed: 0, failed: 0 },
              recentFailures: [],
              latestReconciliation: null,
            }}
            currency="USD"
            loading={false}
          />
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(
      screen.getByText('No reconciliation runs recorded yet.'),
    ).toBeInTheDocument();
    expect(screen.getByText('No recent webhook failures.')).toBeInTheDocument();
  });
});
