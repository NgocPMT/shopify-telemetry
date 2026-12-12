import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import PaidOutlinedIcon from '@mui/icons-material/PaidOutlined';
import ReplayOutlinedIcon from '@mui/icons-material/ReplayOutlined';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import type { TelemetrySummaryDto } from '../../api/telemetry.ts';
import { formatCurrency, formatInteger } from '../../utils/format.ts';

interface QuickStatsGridProps {
  summary: TelemetrySummaryDto | null;
  loading: boolean;
}

/** 2x2 Crema-style KPI icon cards for store order, payment, and stock counts. */
export function QuickStatsGrid({ summary, loading }: QuickStatsGridProps) {
  const cards = summary
    ? [
        {
          label: 'Orders',
          value: formatInteger(summary.orderCount),
          bgcolor: '#EF5350',
          icon: <ShoppingBagOutlinedIcon />,
        },
        {
          label: 'Paid Amount',
          value: formatCurrency(summary.paidAmount, summary.currency),
          bgcolor: '#1E88E5',
          icon: <PaidOutlinedIcon />,
        },
        {
          label: 'Refunded Orders',
          value: formatCurrency(summary.refundedAmount, summary.currency),
          bgcolor: '#3B358D',
          icon: <ReplayOutlinedIcon />,
        },
        {
          label: 'Low-Stock Items',
          value: formatInteger(summary.lowStockCount),
          bgcolor: '#2E7D32',
          icon: <Inventory2OutlinedIcon />,
        },
      ]
    : [];

  return (
    <Box>
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1.5 }}>
        Quick Statistics
      </Typography>
      <Grid container spacing={2}>
        {loading && !summary
          ? [0, 1, 2, 3].map((idx) => (
              <Grid key={idx} size={{ xs: 12, sm: 6 }}>
                <Card>
                  <CardContent
                    sx={{ display: 'flex', alignItems: 'center', gap: 2 }}
                  >
                    <Skeleton variant="rounded" width={48} height={48} />
                    <Box sx={{ flexGrow: 1 }}>
                      <Skeleton variant="text" width="60%" />
                      <Skeleton variant="text" width="45%" height={32} />
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            ))
          : cards.map((item) => (
              <Grid key={item.label} size={{ xs: 12, sm: 6 }}>
                <Card>
                  <CardContent
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 2,
                      py: 2.25,
                    }}
                  >
                    <Box
                      sx={{
                        width: 48,
                        height: 48,
                        borderRadius: 3,
                        bgcolor: item.bgcolor,
                        color: 'common.white',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {item.icon}
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {item.label}
                      </Typography>
                      <Typography variant="h5" sx={{ fontWeight: 700 }} noWrap>
                        {item.value}
                      </Typography>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            ))}
      </Grid>
    </Box>
  );
}
