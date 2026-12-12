import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { theme } from '../theme/theme.ts';
import { type AppColumn, AppTable } from './AppTable.tsx';

interface Row {
  id: string;
  name: string;
  status: string;
}

const COLUMNS: AppColumn<Row>[] = [
  { id: 'name', label: 'Name', width: '60%', render: (row) => row.name },
  { id: 'status', label: 'Status', width: '40%', render: (row) => row.status },
];

const ROWS: Row[] = [{ id: '1', name: 'Order #1001', status: 'FULFILLED' }];

function renderTable(
  props: Partial<React.ComponentProps<typeof AppTable<Row>>> = {},
) {
  return render(
    <ThemeProvider theme={theme}>
      <AppTable
        columns={COLUMNS}
        rows={ROWS}
        getRowId={(row) => row.id}
        minWidth={800}
        {...props}
      />
    </ThemeProvider>,
  );
}

describe('AppTable', () => {
  it('uses fixed table layout with explicit column widths and minWidth', () => {
    renderTable();

    const table = screen.getByRole('table');
    expect(table).toHaveStyle({
      tableLayout: 'fixed',
      minWidth: '800px',
    });

    const nameHeader = screen.getByRole('columnheader', { name: 'Name' });
    const statusHeader = screen.getByRole('columnheader', { name: 'Status' });
    expect(nameHeader).toHaveStyle({ width: '60%' });
    expect(statusHeader).toHaveStyle({ width: '40%' });
  });

  it('keeps existing rows visible while showing progress during refetch', () => {
    renderTable({ loading: true, rows: ROWS });

    expect(screen.getByText('Order #1001')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('renders centered spinner on initial load when rows are empty', () => {
    renderTable({ loading: true, rows: [] });

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('No records found.')).not.toBeInTheDocument();
  });

  it('renders empty message when not loading and rows are empty', () => {
    renderTable({ loading: false, rows: [], emptyMessage: 'Nothing here.' });

    expect(screen.getByText('Nothing here.')).toBeInTheDocument();
  });
});
