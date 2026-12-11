import DashboardIcon from '@mui/icons-material/Dashboard';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import MenuIcon from '@mui/icons-material/Menu';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import StorefrontIcon from '@mui/icons-material/Storefront';
import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Collapse from '@mui/material/Collapse';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Switch from '@mui/material/Switch';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { fetchHealth } from '../api/telemetry.ts';
import { SIDEBAR_WIDTH } from '../theme/theme.ts';
import type { TelemetryDays } from './dashboardFilters.ts';

type ApiStatus = 'checking' | 'online' | 'offline';

const DATA_FEED_ITEMS = [
  {
    label: 'Orders',
    to: '/orders',
    icon: <ReceiptLongOutlinedIcon fontSize="small" />,
  },
  {
    label: 'Low-Stock Inventory',
    to: '/low-stock',
    icon: <Inventory2OutlinedIcon fontSize="small" />,
  },
];

const NAV_ITEM_SX = {
  borderRadius: 1.5,
  mb: 0.5,
  color: '#B8BECB',
  '&:hover': {
    bgcolor: 'rgba(255, 255, 255, 0.05)',
    color: '#FFFFFF',
  },
  '&.active': {
    bgcolor: 'rgba(255, 255, 255, 0.08)',
    color: '#0A8FDC',
    '& .MuiListItemIcon-root': {
      color: '#0A8FDC',
    },
  },
} as const;

/** Persistent Crema-style dark-sidebar and white-header shell for telemetry routes. */
export function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dashboardsOpen, setDashboardsOpen] = useState(true);
  const [days, setDays] = useState<TelemetryDays>(30);
  const [includeTest, setIncludeTest] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);
  const [apiStatus, setApiStatus] = useState<ApiStatus>('checking');

  useEffect(() => {
    const controller = new AbortController();

    fetchHealth(controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setApiStatus(res.status === 'ok' ? 'online' : 'offline');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setApiStatus('offline');
        }
      });

    return () => {
      controller.abort();
    };
  }, [refreshTick]);

  const handleDaysChange = (
    _event: React.MouseEvent<HTMLElement>,
    nextDays: TelemetryDays | null,
  ) => {
    if (nextDays !== null) {
      setDays(nextDays);
    }
  };

  const drawerContent = (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        bgcolor: '#313541',
        color: '#E5E7EB',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          px: 2.5,
          py: 2,
        }}
      >
        <Avatar
          sx={{
            width: 38,
            height: 38,
            bgcolor: '#F09E2C',
            color: '#FFFFFF',
            fontWeight: 600,
            fontSize: '1rem',
          }}
        >
          S
        </Avatar>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography
            variant="subtitle2"
            noWrap
            sx={{ fontWeight: 600, color: '#FFFFFF', lineHeight: 1.25 }}
          >
            Shopify Store
          </Typography>
          <Typography variant="caption" noWrap sx={{ color: '#9CA3AF' }}>
            Telemetry Console
          </Typography>
        </Box>
        <KeyboardArrowDownIcon fontSize="small" sx={{ color: '#9CA3AF' }} />
      </Box>

      <Divider sx={{ borderColor: 'rgba(255, 255, 255, 0.08)' }} />

      <Typography
        variant="overline"
        sx={{
          px: 2.5,
          pt: 2.25,
          pb: 0.75,
          color: '#8E95A5',
          fontSize: '0.7rem',
          letterSpacing: 1,
        }}
      >
        APPLICATION
      </Typography>

      <List sx={{ px: 1.5, py: 0 }}>
        <ListItemButton
          onClick={() => setDashboardsOpen((prev) => !prev)}
          aria-expanded={dashboardsOpen}
          sx={{
            borderRadius: 1.5,
            mb: 0.5,
            color: '#E5E7EB',
            '&:hover': {
              bgcolor: 'rgba(255, 255, 255, 0.05)',
            },
          }}
        >
          <ListItemIcon sx={{ minWidth: 34, color: '#B8BECB' }}>
            <DashboardIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText
            primary="Dashboards"
            slotProps={{
              primary: {
                variant: 'body2',
                sx: { fontWeight: 500 },
              },
            }}
          />
          {dashboardsOpen ? (
            <KeyboardArrowDownIcon fontSize="small" sx={{ color: '#9CA3AF' }} />
          ) : (
            <KeyboardArrowRightIcon
              fontSize="small"
              sx={{ color: '#9CA3AF' }}
            />
          )}
        </ListItemButton>

        <Collapse in={dashboardsOpen} timeout="auto">
          <List disablePadding>
            <ListItemButton
              component={NavLink}
              to="/"
              end
              onClick={() => setMobileOpen(false)}
              sx={{ ...NAV_ITEM_SX, pl: 6 }}
            >
              <ListItemText
                primary="Overview"
                slotProps={{
                  primary: {
                    variant: 'body2',
                    sx: { fontWeight: 500 },
                  },
                }}
              />
            </ListItemButton>
          </List>
        </Collapse>
      </List>

      <Typography
        variant="overline"
        sx={{
          px: 2.5,
          pt: 2,
          pb: 0.75,
          color: '#8E95A5',
          fontSize: '0.7rem',
          letterSpacing: 1,
        }}
      >
        DATA FEEDS
      </Typography>

      <List sx={{ px: 1.5, py: 0 }}>
        {DATA_FEED_ITEMS.map((item) => (
          <ListItemButton
            key={item.to}
            component={NavLink}
            to={item.to}
            onClick={() => setMobileOpen(false)}
            sx={NAV_ITEM_SX}
          >
            <ListItemIcon sx={{ minWidth: 34, color: '#8E95A5' }}>
              {item.icon}
            </ListItemIcon>
            <ListItemText
              primary={item.label}
              slotProps={{
                primary: {
                  variant: 'body2',
                  sx: { fontWeight: 500 },
                },
              }}
            />
          </ListItemButton>
        ))}
      </List>
    </Box>
  );

  const statusChip =
    apiStatus === 'online'
      ? { label: 'API: Online', color: 'success' as const }
      : apiStatus === 'offline'
        ? { label: 'API: Offline', color: 'error' as const }
        : { label: 'API: Checking', color: 'default' as const };

  return (
    <Box
      sx={{
        display: 'flex',
        minHeight: '100vh',
        bgcolor: 'background.default',
      }}
    >
      <Box
        component="nav"
        aria-label="Telemetry navigation"
        sx={{ width: { md: SIDEBAR_WIDTH }, flexShrink: { md: 0 } }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': {
              width: SIDEBAR_WIDTH,
              boxSizing: 'border-box',
              borderRight: 'none',
            },
          }}
        >
          {drawerContent}
        </Drawer>
        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': {
              width: SIDEBAR_WIDTH,
              boxSizing: 'border-box',
              borderRight: 'none',
            },
          }}
        >
          {drawerContent}
        </Drawer>
      </Box>

      <Box
        sx={{
          flexGrow: 1,
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
        }}
      >
        <AppBar position="sticky" color="inherit">
          <Toolbar sx={{ gap: 1.5, flexWrap: 'wrap', minHeight: 64 }}>
            <IconButton
              color="inherit"
              edge="start"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen((prev) => !prev)}
              sx={{ display: { md: 'none' } }}
            >
              <MenuIcon />
            </IconButton>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box
                sx={{
                  width: 30,
                  height: 30,
                  borderRadius: 1.5,
                  bgcolor: 'secondary.main',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'common.white',
                }}
              >
                <StorefrontIcon sx={{ fontSize: 18 }} />
              </Box>
              <Typography
                variant="h6"
                sx={{
                  fontWeight: 700,
                  letterSpacing: 0.3,
                  color: 'text.primary',
                }}
              >
                Shopify Telemetry
              </Typography>
            </Box>

            <Box sx={{ flexGrow: 1 }} />

            <ToggleButtonGroup
              size="small"
              exclusive
              value={days}
              onChange={handleDaysChange}
              aria-label="Telemetry date range"
            >
              <ToggleButton value={7}>7d</ToggleButton>
              <ToggleButton value={30}>30d</ToggleButton>
              <ToggleButton value={90}>90d</ToggleButton>
            </ToggleButtonGroup>

            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={includeTest}
                  onChange={(_event, checked) => setIncludeTest(checked)}
                />
              }
              label="Include Test Orders"
              slotProps={{
                typography: { variant: 'body2' },
              }}
              sx={{ mr: 0 }}
            />

            <Divider
              orientation="vertical"
              flexItem
              sx={{ display: { xs: 'none', sm: 'block' }, my: 1.5 }}
            />

            <Chip
              size="small"
              label={statusChip.label}
              color={statusChip.color}
              variant="outlined"
            />

            <Divider
              orientation="vertical"
              flexItem
              sx={{ display: { xs: 'none', sm: 'block' }, my: 1.5 }}
            />

            <IconButton
              aria-label="Refresh telemetry"
              onClick={() => {
                setApiStatus('checking');
                setRefreshTick((prev) => prev + 1);
              }}
              color="primary"
            >
              <RefreshIcon fontSize="small" />
            </IconButton>
          </Toolbar>
        </AppBar>

        <Box component="main" sx={{ flexGrow: 1, p: { xs: 2, md: 3 } }}>
          <Outlet context={{ days, includeTest, refreshTick }} />
        </Box>
      </Box>
    </Box>
  );
}
