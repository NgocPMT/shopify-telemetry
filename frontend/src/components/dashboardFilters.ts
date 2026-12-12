import { useOutletContext } from 'react-router';

export type TelemetryDays = 7 | 30 | 90;

export interface DashboardFilterContextValue {
  days: TelemetryDays;
  refreshTick: number;
}

/** Read shared dashboard time-range and refresh filters from layout Outlet context. */
export function useDashboardFilters(): DashboardFilterContextValue {
  return useOutletContext<DashboardFilterContextValue>();
}
