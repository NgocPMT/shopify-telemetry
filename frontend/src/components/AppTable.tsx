import React from 'react';
import {
    CircularProgress,
    LinearProgress,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TablePagination,
    TableRow,
    Typography,
} from '@mui/material';

export interface AppColumn<T> {
    id: string;
    label: string;
    align?: 'left' | 'right' | 'center';
    width?: string | number;
    render: (row: T) => React.ReactNode;
}

interface AppTableProps<T> {
    columns: AppColumn<T>[];
    rows: T[];
    getRowId: (row: T) => string;
    loading?: boolean;
    emptyMessage?: string;
    minWidth?: number;
    totalCount?: number;
    page?: number;
    rowsPerPage?: number;
    onPageChange?: (newPage: number) => void;
    onRowsPerPageChange?: (newRowsPerPage: number) => void;
}

export function AppTable<T>({
    columns,
    rows,
    getRowId,
    loading = false,
    emptyMessage = 'No records found.',
    minWidth,
    totalCount,
    page = 0,
    rowsPerPage = 10,
    onPageChange,
    onRowsPerPageChange,
}: AppTableProps<T>) {
    const isInitialLoading = loading && rows.length === 0;
    const isRefetching = loading && rows.length > 0;

    return (
        <Paper variant="outlined" sx={{ position: 'relative' }}>
            {isRefetching && (
                <LinearProgress
                    sx={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1 }}
                />
            )}
            <TableContainer>
                <Table size="small" sx={{ tableLayout: 'fixed', minWidth }}>
                    <TableHead>
                        <TableRow>
                            {columns.map((col) => (
                                <TableCell
                                    key={col.id}
                                    align={col.align ?? 'left'}
                                    sx={col.width !== undefined ? { width: col.width } : undefined}
                                >
                                    {col.label}
                                </TableCell>
                            ))}
                        </TableRow>
                    </TableHead>
                    <TableBody
                        sx={isRefetching ? { opacity: 0.6, pointerEvents: 'none' } : undefined}
                    >
                        {isInitialLoading ? (
                            <TableRow>
                                <TableCell colSpan={columns.length} align="center" sx={{ py: 4 }}>
                                    <CircularProgress size={24} />
                                </TableCell>
                            </TableRow>
                        ) : rows.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={columns.length} align="center" sx={{ py: 4 }}>
                                    <Typography variant="body2" color="text.secondary">
                                        {emptyMessage}
                                    </Typography>
                                </TableCell>
                            </TableRow>
                        ) : (
                            rows.map((row) => (
                                <TableRow key={getRowId(row)} hover>
                                    {columns.map((col) => (
                                        <TableCell key={col.id} align={col.align ?? 'left'}>
                                            {col.render(row)}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </TableContainer>
            {typeof totalCount === 'number' && onPageChange && onRowsPerPageChange && (
                <TablePagination
                    component="div"
                    count={totalCount}
                    page={page}
                    rowsPerPage={rowsPerPage}
                    rowsPerPageOptions={[10, 25, 50]}
                    onPageChange={(_, nextPage) => onPageChange(nextPage)}
                    onRowsPerPageChange={(e) => onRowsPerPageChange(Number(e.target.value))}
                />
            )}
        </Paper>
    );
}