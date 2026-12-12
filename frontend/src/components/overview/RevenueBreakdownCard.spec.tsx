import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { TelemetrySummaryDto } from '../../api/telemetry.ts';
import { theme } from '../../theme/theme.ts';
import { RevenueBreakdownCard } from './RevenueBreakdownCard.tsx';

const SAMPLE_SUMMARY: TelemetrySummaryDto = {
  days: 30,
  includeTest: true,
  currency: 'USD',
  orderCount: 20,
  cancelledOrderCount: 1,
  refundedOrderCount: 1,
  grossTotalAmount: '1000.00',
  paidAmount: '800.00',
  refundedAmount: '100.00',
  netRevenueAmount: '700.00',
  lowStockCount: 2,
  webhookCounts: { queued: 0, processed: 20, failed: 0 },
};

describe('RevenueBreakdownCard', () => {
  it('renders donut paid percentage and itemized revenue breakdown', () => {
    render(
      <ThemeProvider theme={theme}>
        <RevenueBreakdownCard summary={SAMPLE_SUMMARY} loading={false} />
      </ThemeProvider>,
    );

    expect(screen.getByText('Revenue Breakdown')).toBeInTheDocument();
    expect(screen.getByText('80%')).toBeInTheDocument();
    expect(screen.getByText('Net Revenue:')).toBeInTheDocument();
    expect(screen.getByText('$700.00')).toBeInTheDocument();
    expect(screen.getByText('Paid:')).toBeInTheDocument();
    expect(screen.getByText('$800.00')).toBeInTheDocument();
    expect(screen.getByText('Refunded:')).toBeInTheDocument();
    expect(screen.getByText('$100.00')).toBeInTheDocument();
  });

  it('handles zero gross revenue without division by zero', () => {
    render(
      <ThemeProvider theme={theme}>
        <RevenueBreakdownCard
          summary={{
            ...SAMPLE_SUMMARY,
            grossTotalAmount: '0.00',
            paidAmount: '0.00',
            refundedAmount: '0.00',
            netRevenueAmount: '0.00',
          }}
          loading={false}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(
      screen.getByText('No revenue breakdown available.'),
    ).toBeInTheDocument();
  });
});
