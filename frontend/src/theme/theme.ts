import { createTheme } from '@mui/material/styles';

export const SIDEBAR_WIDTH = 260;

export const theme = createTheme({
  cssVariables: true,
  palette: {
    primary: {
      main: '#3B358D',
      dark: '#2D276E',
      light: '#5B54B4',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#0A8FDC',
      contrastText: '#FFFFFF',
    },
    success: {
      main: '#2E7D32',
    },
    warning: {
      main: '#ED6C02',
    },
    error: {
      main: '#D32F2F',
    },
    info: {
      main: '#0288D1',
    },
    background: {
      default: '#F4F7FE',
      paper: '#FFFFFF',
    },
    text: {
      primary: '#111827',
      secondary: '#6B7280',
    },
  },
  shape: {
    borderRadius: 16,
  },
  typography: {
    fontFamily:
      'Roboto, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h5: {
      fontWeight: 600,
    },
    h6: {
      fontWeight: 600,
    },
    subtitle1: {
      fontWeight: 500,
    },
  },
  components: {
    MuiCard: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          borderRadius: 16,
          boxShadow: '0 10px 30px -12px rgba(17, 24, 39, 0.08)',
          border: '1px solid rgba(17, 24, 39, 0.05)',
        },
      },
    },
    MuiAppBar: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundColor: '#FFFFFF',
          color: '#111827',
          borderBottom: '1px solid rgba(17, 24, 39, 0.08)',
        },
      },
    },
  },
});
