import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { Navigate, Route, Routes } from 'react-router';
import { DashboardLayout } from './components/DashboardLayout.tsx';
import { useDashboardFilters } from './components/dashboardFilters.ts';
import { OverviewPage } from './pages/OverviewPage.tsx';

function RouteShellSection({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  const { days, includeTest } = useDashboardFilters();

  return (
    <Box>
      <Typography variant="h5" gutterBottom>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {`${subtitle} • Window: ${days}d • Test orders: ${includeTest ? 'included' : 'excluded'}`}
      </Typography>
    </Box>
  );
}

export function App() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route index element={<OverviewPage />} />
        <Route
          path="orders"
          element={
            <RouteShellSection
              title="Orders"
              subtitle="Paginated Shopify order telemetry"
            />
          }
        />
        <Route
          path="low-stock"
          element={
            <RouteShellSection
              title="Low-Stock Inventory"
              subtitle="Tracked inventory items at or below threshold"
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default App;
