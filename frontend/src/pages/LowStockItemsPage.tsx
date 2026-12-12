import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';
import {
  fetchLowStockInventory,
  type LowStockItemDto,
} from '../api/telemetry.ts';
import { type AppColumn, AppTable } from '../components/AppTable.tsx';

const LOW_STOCK_COLUMNS: AppColumn<LowStockItemDto>[] = [
  {
    id: 'sku',
    label: 'SKU',
    width: '16%',
    render: (row) => (
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {row.sku ?? '—'}
      </Typography>
    ),
  },
  {
    id: 'productTitle',
    label: 'Product Title',
    width: '26%',
    render: (row) => row.productTitle ?? '—',
  },
  {
    id: 'variantTitle',
    label: 'Variant',
    width: '18%',
    render: (row) => row.variantTitle ?? '—',
  },
  {
    id: 'available',
    label: 'Available',
    align: 'right',
    width: '10%',
    render: (row) =>
      row.available < row.lowStockThreshold ? (
        <Chip label={row.available} size="small" color="error" />
      ) : (
        <Chip label={row.available} size="small" variant="outlined" />
      ),
  },
  {
    id: 'lowStockThreshold',
    label: 'Reorder Threshold',
    align: 'right',
    width: '14%',
    render: (row) => row.lowStockThreshold,
  },
  {
    id: 'locationName',
    label: 'Location',
    width: '16%',
    render: (row) => row.locationName ?? '—',
  },
];

export function LowStockItemsPage() {
  const [items, setItems] = useState<LowStockItemDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchLowStockInventory(
      {
        limit: rowsPerPage,
        offset: page * rowsPerPage,
      },
      controller.signal,
    )
      .then((res) => {
        setItems(res.items);
        setTotalCount(res.total);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : 'Failed to load low-stock inventory.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [page, rowsPerPage]);

  return (
    <Box>
      <Stack spacing={2}>
        <Box>
          <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
            Low-Stock Inventory
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Tracked inventory items at or below reorder threshold
          </Typography>
        </Box>

        {error && <Alert severity="error">{error}</Alert>}

        <AppTable
          columns={LOW_STOCK_COLUMNS}
          rows={items}
          getRowId={(row) =>
            `${row.shopifyInventoryItemId}-${row.shopifyLocationId}`
          }
          loading={loading}
          emptyMessage="No low-stock items found."
          minWidth={850}
          totalCount={totalCount}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={setPage}
          onRowsPerPageChange={(nextRowsPerPage) => {
            setRowsPerPage(nextRowsPerPage);
            setPage(0);
          }}
        />
      </Stack>
    </Box>
  );
}
