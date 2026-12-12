import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { TelemetrySummaryDto } from '../../api/telemetry.ts';
import { theme } from '../../theme/theme.ts';
import { QuickStatsGrid } from './QuickStatsGrid.tsx';

const SAMPLE_SUMMARY: TelemetrySummaryDto = {
  days: 30,
  includeTest: true,
  currency: 'USD',
  orderCount: 142,
  cancelledOrderCount: 4,
  refundedOrderCount: 3,
  grossTotalAmount: '18500.00',
  paidAmount: '17250.50',
  refundedAmount: '450.00',
  netRevenueAmount: '16800.50',
  lowStockCount: 7,
  webhookCounts: { queued: 2, processed: 95, failed: 1 },
};

describe('QuickStatsGrid', () => {
  it('renders all 4 quick statistic cards with formatted telemetry values', () => {
    render(
      <ThemeProvider theme={theme}>
        <QuickStatsGrid summary={SAMPLE_SUMMARY} loading={false} />
      </ThemeProvider>,
    );

    expect(screen.getByText('Quick Statistics')).toBeInTheDocument();
    expect(screen.getByText('Orders')).toBeInTheDocument();
    expect(screen.getByText('142')).toBeInTheDocument();
    expect(screen.getByText('Paid Amount')).toBeInTheDocument();
    expect(screen.getByText('$17,250.50')).toBeInTheDocument();
    expect(screen.getByText('Refunded Orders')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('Low-Stock Items')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
  });

  it('renders loading skeletons when summary is null and loading is true', () => {
    const { container } = render(
      <ThemeProvider theme={theme}>
        <QuickStatsGrid summary={null} loading />
      </ThemeProvider>,
    );

    expect(screen.getByText('Quick Statistics')).toBeInTheDocument();
    expect(
      container.querySelectorAll('.MuiSkeleton-root').length,
    ).toBeGreaterThan(0);
  });
});
