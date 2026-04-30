import type { LucideIcon } from 'lucide-react';
import { ChevronLeft, Leaf, LogOut, Settings2 } from 'lucide-react';
import { NavLink } from 'react-router-dom';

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
  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-30 flex border-r border-border bg-card/95 backdrop-blur-md transition-all duration-200',
        collapsed ? 'w-14' : 'w-60',
      )}
    >
      <div className="flex h-full w-full flex-col">
        <div className="flex items-center justify-between border-b border-border px-4 py-4">
          <div className={cn('flex items-center gap-3', collapsed && 'justify-center')}>
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl border border-primary/25 bg-primary/15 text-primary">
              <Leaf className="h-4 w-4" />
            </div>
            {!collapsed ? (
              <div>
                <p className="text-sm font-semibold text-text-primary">AntiCarbon</p>
                <p className="text-xs text-text-muted">Environmental control</p>
              </div>
            ) : null}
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

        <nav className="flex-1 space-y-1 px-2 py-4">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'group flex items-center rounded-2xl border px-3 py-3 text-sm transition-all duration-150',
                  collapsed ? 'justify-center' : 'gap-3',
                  isActive
                    ? 'border-primary/30 bg-primary/12 text-text-primary'
                    : 'border-transparent text-text-secondary hover:border-border hover:bg-card-hover hover:text-text-primary',
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {!collapsed ? (
                <>
                  <span className="flex-1">{item.label}</span>
                  {item.badge ? <Badge tone="info">{item.badge}</Badge> : null}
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
                'mb-2 flex items-center rounded-2xl border px-3 py-3 text-sm transition-all duration-150',
                collapsed ? 'justify-center' : 'gap-3',
                isActive
                  ? 'border-primary/30 bg-primary/12 text-text-primary'
                  : 'border-transparent text-text-secondary hover:border-border hover:bg-card-hover hover:text-text-primary',
              )
            }
          >
            <Settings2 className="h-4 w-4 shrink-0" />
            {!collapsed ? <span>Settings</span> : null}
          </NavLink>

          <div className={cn('rounded-2xl border border-border bg-page/60 p-3', collapsed && 'px-2')}>
            <div className={cn('flex items-center gap-3', collapsed && 'justify-center')}>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 font-semibold text-primary">
                {getInitials(user?.full_name ?? user?.email)}
              </div>
              {!collapsed ? (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text-primary">{user?.full_name ?? 'Authenticated user'}</p>
                  <p className="truncate text-xs text-text-muted">{user?.email ?? 'Profile pending'}</p>
                </div>
              ) : null}
            </div>
            {!collapsed ? (
              <div className="mt-3 flex items-center justify-between gap-2">
                <Badge tone={user?.role === 'admin' ? 'info' : 'neutral'}>{user?.role ? ROLE_LABELS[user.role] : 'Member'}</Badge>
                <Button variant="ghost" size="icon" className="h-9 w-9" onClick={onLogout} aria-label="Logout">
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <Button variant="ghost" size="icon" className="mt-2 w-full" onClick={onLogout} aria-label="Logout">
                <LogOut className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
