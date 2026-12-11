import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { DailyRevenuePointDto } from '../../api/telemetry.ts';
import { theme } from '../../theme/theme.ts';
import { RevenueTrendChart } from './RevenueTrendChart.tsx';

const SAMPLE_SERIES: DailyRevenuePointDto[] = [
  {
    date: '2026-12-01',
    orderCount: 5,
    grossTotalAmount: '500.00',
    paidAmount: '480.00',
    refundedAmount: '20.00',
    netRevenueAmount: '460.00',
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

describe('RevenueTrendChart', () => {
  it('renders metric tabs and switches active tab', () => {
    render(
      <ThemeProvider theme={theme}>
        <RevenueTrendChart
          series={SAMPLE_SERIES}
          currency="USD"
          loading={false}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText('Statistics')).toBeInTheDocument();
    const netTab = screen.getByRole('tab', { name: 'Net Revenue' });
    const ordersTab = screen.getByRole('tab', { name: 'Orders' });

    expect(netTab).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(ordersTab);
    expect(ordersTab).toHaveAttribute('aria-selected', 'true');
  });

  it('renders empty state when daily series is empty', () => {
    render(
      <ThemeProvider theme={theme}>
        <RevenueTrendChart series={[]} currency="USD" loading={false} />
      </ThemeProvider>,
    );

    expect(
      screen.getByText('No daily telemetry data for this range.'),
    ).toBeInTheDocument();
  });
});
