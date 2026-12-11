import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { SparkLineChart } from '@mui/x-charts/SparkLineChart';
import type {
  DailyRevenuePointDto,
  TelemetrySummaryDto,
} from '../../api/telemetry.ts';
import { formatCurrency, parseAmount } from '../../utils/format.ts';

interface RevenueHeroCardProps {
  summary: TelemetrySummaryDto | null;
  series: DailyRevenuePointDto[];
  loading: boolean;
}

/** Deep-indigo hero card displaying net revenue, gross/refunded totals, and daily sparkline. */
export function RevenueHeroCard({
  summary,
  series,
  loading,
}: RevenueHeroCardProps) {
  const sparklineData = series.map((point) =>
    parseAmount(point.netRevenueAmount),
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1.5 }}>
        Total Revenue
      </Typography>
      <Card
        sx={{
          flexGrow: 1,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          border: 'none',
        }}
      >
        <CardContent
          sx={{
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 2,
            p: 3,
          }}
        >
          {loading && !summary ? (
            <Box>
              <Skeleton
                variant="text"
                width="55%"
                height={42}
                sx={{ bgcolor: 'rgba(255,255,255,0.18)' }}
              />
              <Skeleton
                variant="text"
                width="35%"
                sx={{ bgcolor: 'rgba(255,255,255,0.14)' }}
              />
            </Box>
          ) : summary ? (
            <>
              <Box>
                <Typography variant="h4" sx={{ fontWeight: 700 }}>
                  {formatCurrency(summary.netRevenueAmount, summary.currency)}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ color: 'rgba(255, 255, 255, 0.78)', mt: 0.5 }}
                >
                  {`Net Revenue (${summary.days}d)`}
                </Typography>
              </Box>

              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'space-between',
                  gap: 2,
                  flexWrap: 'wrap',
                }}
              >
                <Box sx={{ display: 'flex', gap: 3 }}>
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                      {formatCurrency(
                        summary.grossTotalAmount,
                        summary.currency,
                      )}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{ color: 'rgba(255, 255, 255, 0.72)' }}
                    >
                      Gross Total
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                      {formatCurrency(summary.refundedAmount, summary.currency)}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{ color: 'rgba(255, 255, 255, 0.72)' }}
                    >
                      Refunded
                    </Typography>
                  </Box>
                </Box>

                <Box sx={{ flexGrow: 1, minWidth: 140, maxWidth: 260 }}>
                  {sparklineData.length > 0 ? (
                    <SparkLineChart
                      data={sparklineData}
                      height={84}
                      color="#FBC02D"
                      curve="natural"
                      showTooltip
                      showHighlight
                    />
                  ) : (
                    <Typography
                      variant="caption"
                      sx={{ color: 'rgba(255, 255, 255, 0.72)' }}
                    >
                      No daily trend data
                    </Typography>
                  )}
                </Box>
              </Box>
            </>
          ) : null}
        </CardContent>
      </Card>
    </Box>
  );
}
