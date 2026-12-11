import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Grid from '@mui/material/Grid';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { BarChart } from '@mui/x-charts/BarChart';
import { Link } from 'react-router';
import type { PipelineHealthResponseDto } from '../../api/telemetry.ts';
import {
  formatCurrency,
  formatDateTime,
  formatInteger,
} from '../../utils/format.ts';

interface PipelineHealthCardProps {
  pipeline: PipelineHealthResponseDto | null;
  currency: string | null;
  loading: boolean;
}

/** Bottom-row cards showing webhook queue/failure counts, reconciliation, and feed links. */
export function PipelineHealthCard({
  pipeline,
  currency,
  loading,
}: PipelineHealthCardProps) {
  const counts = pipeline?.webhookCounts ?? {
    queued: 0,
    processed: 0,
    failed: 0,
  };

  return (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12, lg: 5 }}>
        <Card sx={{ height: '100%' }}>
          <CardContent
            sx={{
              p: 3,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 2,
              height: '100%',
            }}
          >
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                Webhook Pipeline
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Ingestion queue and delivery status
              </Typography>
            </Box>

            {loading && !pipeline ? (
              <Skeleton variant="rounded" height={190} />
            ) : (
              <>
                <BarChart
                  height={190}
                  xAxis={[
                    {
                      scaleType: 'band',
                      data: ['Queued', 'Processed', 'Failed'],
                    },
                  ]}
                  series={[
                    {
                      data: [counts.queued, counts.processed, counts.failed],
                      color: '#3B358D',
                    },
                  ]}
                  margin={{ top: 12, right: 12, bottom: 28, left: 36 }}
                />

                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Chip
                    size="small"
                    label={`Queued: ${formatInteger(counts.queued)}`}
                    color="info"
                    variant="outlined"
                  />
                  <Chip
                    size="small"
                    label={`Processed: ${formatInteger(counts.processed)}`}
                    color="success"
                    variant="outlined"
                  />
                  <Chip
                    size="small"
                    label={`Failed: ${formatInteger(counts.failed)}`}
                    color={counts.failed > 0 ? 'error' : 'default'}
                    variant="outlined"
                  />
                </Box>
              </>
            )}

            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', pt: 0.5 }}>
              <Button
                component={Link}
                to="/orders"
                size="small"
                variant="outlined"
                endIcon={<ArrowForwardIcon fontSize="small" />}
              >
                View Orders
              </Button>
              <Button
                component={Link}
                to="/low-stock"
                size="small"
                variant="outlined"
                endIcon={<ArrowForwardIcon fontSize="small" />}
              >
                View Low-Stock
              </Button>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      <Grid size={{ xs: 12, lg: 7 }}>
        <Card sx={{ height: '100%' }}>
          <CardContent
            sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}
          >
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              Reconciliation & Recent Failures
            </Typography>

            {loading && !pipeline ? (
              <Skeleton variant="rounded" height={200} />
            ) : (
              <>
                <Box
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    bgcolor: 'background.default',
                  }}
                >
                  {pipeline?.latestReconciliation ? (
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 1.5,
                      }}
                    >
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {`Latest Reconciliation (${pipeline.latestReconciliation.reportDate})`}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {`Checked ${formatInteger(pipeline.latestReconciliation.ordersChecked)} orders • Backfilled ${formatInteger(pipeline.latestReconciliation.ordersBackfilled)} • Net ${formatCurrency(pipeline.latestReconciliation.netRevenueAmount, currency)}`}
                        </Typography>
                      </Box>
                      <Chip
                        size="small"
                        label={pipeline.latestReconciliation.status}
                        color={
                          pipeline.latestReconciliation.status === 'COMPLETED'
                            ? 'success'
                            : 'warning'
                        }
                      />
                    </Box>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      No reconciliation runs recorded yet.
                    </Typography>
                  )}
                </Box>

                <Divider />

                <Box
                  sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}
                >
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    Recent Webhook Failures
                  </Typography>
                  {pipeline && pipeline.recentFailures.length > 0 ? (
                    pipeline.recentFailures.map((failure) => (
                      <Box
                        key={failure.id}
                        sx={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          gap: 2,
                          py: 0.75,
                          borderBottom: '1px solid rgba(17, 24, 39, 0.06)',
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontWeight: 500 }}>
                            {failure.topic}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            noWrap
                          >
                            {failure.errorMessage || 'Unknown error'}
                          </Typography>
                        </Box>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ flexShrink: 0 }}
                        >
                          {formatDateTime(failure.receivedAt)}
                        </Typography>
                      </Box>
                    ))
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      No recent webhook failures.
                    </Typography>
                  )}
                </Box>
              </>
            )}
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );
}
