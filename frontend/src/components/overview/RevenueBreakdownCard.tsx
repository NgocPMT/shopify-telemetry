import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { PieChart } from '@mui/x-charts/PieChart';
import type { TelemetrySummaryDto } from '../../api/telemetry.ts';
import { formatCurrency, parseAmount } from '../../utils/format.ts';

interface RevenueBreakdownCardProps {
  summary: TelemetrySummaryDto | null;
  loading: boolean;
}

/** Donut chart and itemized breakdown of Net Revenue, Paid, and Refunded totals. */
export function RevenueBreakdownCard({
  summary,
  loading,
}: RevenueBreakdownCardProps) {
  const gross = summary ? parseAmount(summary.grossTotalAmount) : 0;
  const paid = summary ? parseAmount(summary.paidAmount) : 0;
  const refunded = summary ? parseAmount(summary.refundedAmount) : 0;
  const net = summary ? parseAmount(summary.netRevenueAmount) : 0;
  const unpaid = Math.max(0, gross - paid);
  const paidPercent = gross > 0 ? Math.round((paid / gross) * 100) : 0;

  const pieSlices = [
    { id: 'net', value: net, label: 'Net Revenue', color: '#EF5350' },
    { id: 'refunded', value: refunded, label: 'Refunded', color: '#1E88E5' },
    { id: 'unpaid', value: unpaid, label: 'Unpaid', color: '#CBD5E1' },
  ].filter((slice) => slice.value > 0);

  const breakdownRows = summary
    ? [
        {
          label: 'Net Revenue:',
          value: formatCurrency(summary.netRevenueAmount, summary.currency),
          color: '#EF5350',
        },
        {
          label: 'Paid:',
          value: formatCurrency(summary.paidAmount, summary.currency),
          color: '#2E7D32',
        },
        {
          label: 'Refunded:',
          value: formatCurrency(summary.refundedAmount, summary.currency),
          color: '#1E88E5',
        },
      ]
    : [];

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent
        sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}
      >
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          Revenue Breakdown
        </Typography>

        {loading && !summary ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <Skeleton variant="circular" width={160} height={160} />
          </Box>
        ) : (
          <>
            <Box
              sx={{
                position: 'relative',
                height: 190,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {pieSlices.length > 0 ? (
                <PieChart
                  height={190}
                  hideLegend
                  series={[
                    {
                      innerRadius: 56,
                      outerRadius: 76,
                      paddingAngle: 2,
                      cornerRadius: 4,
                      data: pieSlices,
                    },
                  ]}
                />
              ) : (
                <Box
                  sx={{
                    width: 152,
                    height: 152,
                    borderRadius: '50%',
                    border: '16px solid #E5E7EB',
                  }}
                />
              )}

              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                }}
              >
                <Typography variant="h5" sx={{ fontWeight: 700 }}>
                  {`${paidPercent}%`}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Paid
                </Typography>
              </Box>
            </Box>

            {pieSlices.length === 0 ? (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ textAlign: 'center' }}
              >
                No revenue breakdown available.
              </Typography>
            ) : null}

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {breakdownRows.map((row) => (
                <Box
                  key={row.label}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box
                      sx={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        bgcolor: row.color,
                      }}
                    />
                    <Typography variant="body2" color="text.secondary">
                      {row.label}
                    </Typography>
                  </Box>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {row.value}
                  </Typography>
                </Box>
              ))}
            </Box>
          </>
        )}
      </CardContent>
    </Card>
  );
}
