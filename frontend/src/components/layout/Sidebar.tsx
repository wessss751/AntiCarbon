import type { LucideIcon } from 'lucide-react';
import { ChevronLeft, LogOut, Settings2 } from 'lucide-react';
import { NavLink } from 'react-router-dom';

import { BrandLogo } from '../brand/BrandLogo';
import { useI18n } from '../../i18n/I18nProvider';
import type { AuthUser } from '../../stores/authStore';
import { ROLE_LABELS } from '../../utils/constants';
import { cn } from '../../utils/cn';
import { getInitials } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export interface SidebarItem {
  label: string;
  to: string;
  icon: LucideIcon;
  badge?: number | string;
}

interface SidebarProps {
  collapsed: boolean;
  items: SidebarItem[];
  onLogout: () => void;
  onToggle: () => void;
  user: AuthUser | null;
}

export function Sidebar({ collapsed, items, onLogout, onToggle, user }: SidebarProps) {
  const { t } = useI18n();

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-30 flex border-r border-border bg-card/95 backdrop-blur-md transition-all duration-200',
        collapsed ? 'w-16' : 'w-72',
      )}
    >
      <div className="flex h-full w-full flex-col">
        <div className="flex items-center justify-between border-b border-border px-4 py-4">
          <div className={cn('min-w-0', collapsed ? 'flex w-full justify-center' : 'flex-1')}>
            {collapsed ? (
              <BrandLogo variant="icon" className="h-7 w-7" alt="AntiCarbon icon" />
            ) : (
              <div className="flex min-w-0 items-center gap-3">
                <BrandLogo variant="icon" className="h-8 w-8 shrink-0" alt="AntiCarbon icon" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-none text-text-primary">AntiCarbon</p>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-text-muted">{t('Control Surface')}</p>
                </div>
              </div>
            )}
          </div>
          {!collapsed ? (
            <Button variant="ghost" size="icon" onClick={onToggle} aria-label="Collapse sidebar">
              <ChevronLeft className="h-4 w-4" />
            </Button>
          ) : null}
        </div>

        {collapsed ? (
          <div className="border-b border-border px-2 py-3">
            <Button variant="ghost" size="icon" className="w-full" onClick={onToggle} aria-label="Expand sidebar">
              <ChevronLeft className="h-4 w-4 rotate-180" />
            </Button>
          </div>
        ) : null}

        <div className={cn('border-b border-border px-4 py-4', collapsed && 'hidden')}>
          <div className="surface-panel surface-grid rounded-md p-4">
            <p className="label-muted">{t('Mission telemetry')}</p>
            <p className="mt-3 text-sm text-text-primary">{t('Live device streams, threshold state, and forecast readiness stay visible at all times.')}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-2 py-4">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'group flex items-center rounded-md border px-3 py-3 text-sm transition-all duration-150',
                  collapsed ? 'justify-center' : 'gap-3',
                  isActive
                    ? 'border-primary/35 bg-primary/12 text-text-primary'
                    : 'border-transparent text-text-secondary hover:border-border hover:bg-card-hover hover:text-text-primary',
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {!collapsed ? (
                <>
                  <span className="flex-1">{t(item.label)}</span>
                  {item.badge ? <Badge tone="info">{String(item.badge)}</Badge> : null}
                </>
              ) : null}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-border p-2">
          <NavLink
            to="/profile"
            className={({ isActive }) =>
              cn(
                'mb-2 flex items-center rounded-md border px-3 py-3 text-sm transition-all duration-150',
                collapsed ? 'justify-center' : 'gap-3',
                isActive
                  ? 'border-primary/35 bg-primary/12 text-text-primary'
                  : 'border-transparent text-text-secondary hover:border-border hover:bg-card-hover hover:text-text-primary',
              )
            }
          >
            <Settings2 className="h-4 w-4 shrink-0" />
            {!collapsed ? <span>{t('Profile')}</span> : null}
          </NavLink>

          <div className={cn('rounded-md border border-border bg-page/60 p-3', collapsed && 'px-2')}>
            <div className={cn('flex items-center gap-3', collapsed && 'justify-center')}>
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/15 font-semibold text-primary">
                {getInitials(user?.full_name ?? user?.email)}
              </div>
              {!collapsed ? (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text-primary">{user?.full_name ?? t('Authenticated user')}</p>
                  <p className="truncate text-xs text-text-muted">{user?.email ?? t('Profile pending')}</p>
                </div>
              ) : null}
            </div>
            {!collapsed ? (
              <div className="mt-3 flex items-center justify-between gap-2">
                <Badge tone={user?.role === 'admin' ? 'info' : 'neutral'}>
                  {user?.role ? ROLE_LABELS[user.role] : 'Member'}
                </Badge>
                <Button variant="ghost" size="icon" className="h-9 w-9" onClick={onLogout} aria-label={t('Logout')}>
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <Button variant="ghost" size="icon" className="mt-2 w-full" onClick={onLogout} aria-label={t('Logout')}>
                <LogOut className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
