import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Skeleton from '@mui/material/Skeleton';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { LineChart } from '@mui/x-charts/LineChart';
import { useState } from 'react';
import type { DailyRevenuePointDto } from '../../api/telemetry.ts';
import { formatShortDate, parseAmount } from '../../utils/format.ts';

type TrendMetric = 'net' | 'paid' | 'gross' | 'orders';

interface RevenueTrendChartProps {
  series: DailyRevenuePointDto[];
  currency: string | null;
  loading: boolean;
}

const METRIC_TABS: Array<{ key: TrendMetric; label: string }> = [
  { key: 'net', label: 'Net Revenue' },
  { key: 'paid', label: 'Paid' },
  { key: 'gross', label: 'Gross' },
  { key: 'orders', label: 'Orders' },
];

function extractMetricValue(
  point: DailyRevenuePointDto,
  metric: TrendMetric,
): number {
  switch (metric) {
    case 'net':
      return parseAmount(point.netRevenueAmount);
    case 'paid':
      return parseAmount(point.paidAmount);
    case 'gross':
      return parseAmount(point.grossTotalAmount);
    case 'orders':
      return point.orderCount;
  }
}

/** Crema-style Statistics area line chart with switchable revenue and order metrics. */
export function RevenueTrendChart({
  series,
  currency,
  loading,
}: RevenueTrendChartProps) {
  const [metric, setMetric] = useState<TrendMetric>('net');
  const activeTab =
    METRIC_TABS.find((tab) => tab.key === metric) ?? METRIC_TABS[0];

  const labels = series.map((point) => formatShortDate(point.date));
  const values = series.map((point) => extractMetricValue(point, metric));

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ p: 3 }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 1.5,
            mb: 2,
          }}
        >
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              Statistics
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {metric === 'orders'
                ? 'Daily order count'
                : `Daily ${activeTab.label.toLowerCase()} (${currency || 'USD'})`}
            </Typography>
          </Box>

          <Tabs
            value={metric}
            onChange={(_event, next: TrendMetric) => setMetric(next)}
            aria-label="Trend metric selector"
            sx={{
              minHeight: 36,
              '& .MuiTab-root': {
                minHeight: 36,
                textTransform: 'none',
                fontWeight: 500,
                px: 1.5,
              },
            }}
          >
            {METRIC_TABS.map((tab) => (
              <Tab key={tab.key} value={tab.key} label={tab.label} />
            ))}
          </Tabs>
        </Box>

        {loading && series.length === 0 ? (
          <Skeleton variant="rounded" height={260} />
        ) : series.length === 0 ? (
          <Box
            sx={{
              height: 260,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Typography variant="body2" color="text.secondary">
              No daily telemetry data for this range.
            </Typography>
          </Box>
        ) : (
          <LineChart
            height={260}
            xAxis={[{ scaleType: 'point', data: labels }]}
            series={[
              {
                data: values,
                area: true,
                color: '#EF5350',
                showMark: false,
                label: activeTab.label,
              },
            ]}
            margin={{ top: 16, right: 16, bottom: 28, left: 48 }}
          />
        )}
      </CardContent>
    </Card>
  );
}
