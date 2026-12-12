import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type {
  DailyRevenuePointDto,
  TelemetrySummaryDto,
} from '../../api/telemetry.ts';
import { theme } from '../../theme/theme.ts';
import { RevenueHeroCard } from './RevenueHeroCard.tsx';

const SAMPLE_SUMMARY: TelemetrySummaryDto = {
  days: 30,
  includeTest: true,
  currency: 'USD',
  orderCount: 142,
  cancelledOrderCount: 4,
  refundedOrderCount: 2,
  grossTotalAmount: '18500.00',
  paidAmount: '17250.50',
  refundedAmount: '450.00',
  netRevenueAmount: '16800.50',
  lowStockCount: 7,
  webhookCounts: { queued: 2, processed: 95, failed: 1 },
};

const SAMPLE_SERIES: DailyRevenuePointDto[] = [
  {
    date: '2026-12-01',
    orderCount: 5,
    grossTotalAmount: '500.00',
    paidAmount: '500.00',
    refundedAmount: '0.00',
    netRevenueAmount: '500.00',
  },
  {
    date: '2026-12-02',
    orderCount: 8,
    grossTotalAmount: '900.00',
    paidAmount: '850.00',
    refundedAmount: '50.00',
    netRevenueAmount: '800.00',
  },
];

describe('RevenueHeroCard', () => {
  it('renders net revenue, gross total, refunded amount, and sparkline', () => {
    render(
      <ThemeProvider theme={theme}>
        <RevenueHeroCard
          summary={SAMPLE_SUMMARY}
          series={SAMPLE_SERIES}
          loading={false}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText('Total Revenue')).toBeInTheDocument();
    expect(screen.getByText('$16,800.50')).toBeInTheDocument();
    expect(screen.getByText('Net Revenue (30d)')).toBeInTheDocument();
    expect(screen.getByText('$18,500.00')).toBeInTheDocument();
    expect(screen.getByText('Gross Total')).toBeInTheDocument();
    expect(screen.getByText('$450.00')).toBeInTheDocument();
    expect(screen.getByText('Refunded')).toBeInTheDocument();
  });

  it('renders fallback text when daily series is empty', () => {
    render(
      <ThemeProvider theme={theme}>
        <RevenueHeroCard summary={SAMPLE_SUMMARY} series={[]} loading={false} />
      </ThemeProvider>,
    );

    expect(screen.getByText('No daily trend data')).toBeInTheDocument();
  });
});
