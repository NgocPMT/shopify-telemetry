import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import { useEffect, useState } from 'react';
import {
  fetchDailyRevenue,
  fetchPipelineHealth,
  fetchTelemetrySummary,
  type DailyRevenuePointDto,
  type PipelineHealthResponseDto,
  type TelemetrySummaryDto,
} from '../api/telemetry.ts';
import { useDashboardFilters } from '../components/dashboardFilters.ts';
import { PipelineHealthCard } from '../components/overview/PipelineHealthCard.tsx';
import { QuickStatsGrid } from '../components/overview/QuickStatsGrid.tsx';
import { RevenueBreakdownCard } from '../components/overview/RevenueBreakdownCard.tsx';
import { RevenueHeroCard } from '../components/overview/RevenueHeroCard.tsx';
import { RevenueTrendChart } from '../components/overview/RevenueTrendChart.tsx';

/** Main telemetry overview dashboard querying summary, daily revenue, and pipeline health. */
export function OverviewPage() {
  const { days, includeTest, refreshTick } = useDashboardFilters();
  const [summary, setSummary] = useState<TelemetrySummaryDto | null>(null);
  const [series, setSeries] = useState<DailyRevenuePointDto[]>([]);
  const [pipeline, setPipeline] = useState<PipelineHealthResponseDto | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      fetchTelemetrySummary({ days, includeTest }, controller.signal),
      fetchDailyRevenue({ days, includeTest }, controller.signal),
      fetchPipelineHealth({ failedLimit: 5 }, controller.signal),
    ])
      .then(([summaryRes, dailyRes, pipelineRes]) => {
        if (controller.signal.aborted) {
          return;
        }
        setSummary(summaryRes);
        setSeries(dailyRes.series);
        setPipeline(pipelineRes);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        const message =
          err instanceof Error ? err.message : 'Failed to load telemetry data';
        setError(message);
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [days, includeTest, refreshTick]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {error ? <Alert severity="error">{error}</Alert> : null}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <QuickStatsGrid summary={summary} loading={loading} />
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <RevenueHeroCard
            summary={summary}
            series={series}
            loading={loading}
          />
        </Grid>

        <Grid size={{ xs: 12, lg: 8 }}>
          <RevenueTrendChart
            series={series}
            currency={summary?.currency ?? null}
            loading={loading}
          />
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <RevenueBreakdownCard summary={summary} loading={loading} />
        </Grid>

        <Grid size={12}>
          <PipelineHealthCard
            pipeline={pipeline}
            currency={summary?.currency ?? null}
            loading={loading}
          />
        </Grid>
      </Grid>
    </Box>
  );
}
