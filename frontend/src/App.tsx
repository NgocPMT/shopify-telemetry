import { Navigate, Route, Routes } from 'react-router';
import { DashboardLayout } from './components/DashboardLayout.tsx';
import { LowStockItemsPage } from './pages/LowStockItemsPage.tsx';
import { OrdersPage } from './pages/OrdersPage.tsx';
import { OverviewPage } from './pages/OverviewPage.tsx';

export function App() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="low-stock" element={<LowStockItemsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default App;
