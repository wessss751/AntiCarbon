import { Suspense, lazy, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  BarChart3,
  BrainCircuit,
  Cpu,
  LayoutDashboard,
  MapPinned,
  Radio,
  ShieldAlert,
} from 'lucide-react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';

import { listAlerts } from './api/alerts';
import { listDevices } from './api/devices';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { EmptyState } from './components/ui/EmptyState';
import { Skeleton } from './components/ui/Skeleton';
import { useAuth } from './hooks/useAuth';
import { useSiteContext } from './hooks/useSiteContext';
import { useWebSocket } from './hooks/useWebSocket';
import { useI18n } from './i18n/I18nProvider';
import type { UserRole } from './types';
import { cn } from './utils/cn';

const Login = lazy(() => import('./pages/Login').then((module) => ({ default: module.Login })));
const Dashboard = lazy(() => import('./pages/Dashboard').then((module) => ({ default: module.Dashboard })));
const LiveFeed = lazy(() => import('./pages/LiveFeed').then((module) => ({ default: module.LiveFeed })));
const Alerts = lazy(() => import('./pages/Alerts').then((module) => ({ default: module.Alerts })));
const Profile = lazy(() => import('./pages/Profile').then((module) => ({ default: module.Profile })));
const AIPredictions = lazy(() => import('./pages/AIPredictions').then((module) => ({ default: module.AIPredictions })));
const ThresholdConfig = lazy(() => import('./pages/ThresholdConfig').then((module) => ({ default: module.ThresholdConfig })));
const Reports = lazy(() => import('./pages/Reports').then((module) => ({ default: module.Reports })));
const UserManagement = lazy(() => import('./pages/UserManagement').then((module) => ({ default: module.UserManagement })));
const SiteManagement = lazy(() => import('./pages/SiteManagement').then((module) => ({ default: module.SiteManagement })));
const AssetManagement = lazy(() => import('./pages/AssetManagement').then((module) => ({ default: module.AssetManagement })));

interface NavigationItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  roles?: UserRole[];
  badge?: number;
}

function PageFallback() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 w-64" />
      <Skeleton className="h-56 w-full" />
      <Skeleton className="h-80 w-full" />
    </div>
  );
}

function Screen({ children }: { children: ReactNode }) {
  return <Suspense fallback={<PageFallback />}>{children}</Suspense>;
}

function ProtectedRoute({ allowedRoles }: { allowedRoles?: UserRole[] }) {
  const { canAccessRole, isAuthenticated, isHydrated } = useAuth();
  const location = useLocation();

  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page p-6">
        <div className="w-full max-w-lg space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles && !canAccessRole(allowedRoles)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

function GuestRoute() {
  const { isAuthenticated, isHydrated } = useAuth();
  if (!isHydrated) {
    return null;
  }
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : <Outlet />;
}

function MainLayout() {
  const [collapsed, setCollapsed] = useState(() => typeof window !== 'undefined' && window.innerWidth < 1280);
  const { canAccessRole, logoutMutation, user } = useAuth();
  const { selectedSiteId, setSelectedSite, sites } = useSiteContext();
  const { t } = useI18n();

  const devicesQuery = useQuery({
    queryKey: ['layout', 'devices', selectedSiteId],
    enabled: Boolean(selectedSiteId),
    queryFn: () => listDevices({ site_id: selectedSiteId ?? undefined }),
  });

  const firstDeviceId = devicesQuery.data?.[0]?.id ?? null;
  const liveSocket = useWebSocket(firstDeviceId, { enabled: Boolean(firstDeviceId) });

  const alertsQuery = useQuery({
    queryKey: ['layout', 'alerts', selectedSiteId],
    enabled: Boolean(selectedSiteId),
    queryFn: () => listAlerts({ site_id: selectedSiteId ?? undefined, status: 'active' }),
  });

  const unreadCount = alertsQuery.data?.length ?? 0;

  const navItems = useMemo(() => {
    const items: NavigationItem[] = [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
      { label: 'Sites', to: '/sites/manage', icon: MapPinned },
      { label: 'Assets', to: '/assets', icon: Cpu },
      { label: 'Live Feed', to: '/live', icon: Radio },
      { label: 'AI Predictions', to: '/predictions', icon: BrainCircuit, roles: ['admin', 'env_manager', 'analyst'] },
      { label: 'Alerts', to: '/alerts', icon: ShieldAlert, badge: unreadCount },
      { label: 'Reports', to: '/reports', icon: BarChart3, roles: ['admin', 'env_manager', 'site_manager'] },
      { label: 'Thresholds', to: '/alerts/thresholds', icon: AlertTriangle, roles: ['env_manager', 'admin'] },
      { label: 'Team', to: '/admin/users', icon: ShieldAlert, roles: ['admin'] },
    ];

    return items
      .filter((item) => canAccessRole(item.roles))
      .map((item) => ({ label: item.label, to: item.to, icon: item.icon, badge: item.badge }));
  }, [canAccessRole, unreadCount]);

  return (
    <div className="min-h-screen bg-page text-text-primary">
      <Sidebar collapsed={collapsed} items={navItems} onToggle={() => setCollapsed((value) => !value)} onLogout={() => logoutMutation.mutate()} user={user} />
      <div className={cn('min-h-screen transition-all duration-200', collapsed ? 'pl-16' : 'pl-72')}>
        <TopBar
          sites={sites}
          selectedSiteId={selectedSiteId}
          onSelectSite={setSelectedSite}
          liveConnected={liveSocket.status === 'connected'}
          unreadCount={unreadCount}
        />
        <main className="surface-grid min-h-[calc(100vh-80px)] p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function NotFound() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-screen items-center justify-center bg-page p-6">
      <div className="w-full max-w-lg">
        <EmptyState title={t('Route not found')} description={t('The page you requested does not exist in the AntiCarbon workspace.')} />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<Screen><Login /></Screen>} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Screen><Dashboard /></Screen>} />
          <Route path="sites/manage" element={<Screen><SiteManagement /></Screen>} />
          <Route path="assets" element={<Screen><AssetManagement /></Screen>} />
          <Route path="live" element={<Screen><LiveFeed /></Screen>} />
          <Route path="alerts" element={<Screen><Alerts /></Screen>} />
          <Route path="profile" element={<Screen><Profile /></Screen>} />
          <Route element={<ProtectedRoute allowedRoles={['admin', 'env_manager', 'analyst']} />}>
            <Route path="predictions" element={<Screen><AIPredictions /></Screen>} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={['env_manager', 'admin']} />}>
            <Route path="alerts/thresholds" element={<Screen><ThresholdConfig /></Screen>} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={['admin', 'env_manager', 'site_manager']} />}>
            <Route path="reports" element={<Screen><Reports /></Screen>} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="admin/users" element={<Screen><UserManagement /></Screen>} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
