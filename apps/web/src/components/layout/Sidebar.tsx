import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Building2,
  Calendar,
  CalendarDays,
  Clock,
  FileText,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { PERMISSIONS, type Permission } from '@worksphere/shared';
import { usePermissions } from '@/stores/auth-store';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  /** Hide the item unless the current user holds this permission. */
  permission?: Permission;
  /** Match the route exactly (prevents '/' or '/attendance' staying active on children). */
  end?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'General',
    items: [
      { label: 'Dashboard', to: '/', icon: LayoutDashboard, end: true },
      { label: 'Notifications', to: '/notifications', icon: Bell },
    ],
  },
  {
    label: 'Workforce',
    items: [
      { label: 'Employees', to: '/employees', icon: Users },
      {
        label: 'Departments',
        to: '/departments',
        icon: Building2,
        permission: PERMISSIONS.DEPARTMENT_MANAGE,
      },
      { label: 'Contracts', to: '/contracts', icon: FileText },
    ],
  },
  {
    label: 'Time',
    items: [
      { label: 'Attendance', to: '/attendance', icon: Clock, end: true },
      {
        label: 'Reports',
        to: '/attendance/reports',
        icon: BarChart3,
        permission: PERMISSIONS.ATTENDANCE_REPORT,
      },
      { label: 'Leave', to: '/leave', icon: CalendarDays, end: true },
      {
        label: 'Team Calendar',
        to: '/leave/calendar',
        icon: Calendar,
        permission: PERMISSIONS.LEAVE_READ_TEAM,
      },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { label: 'AI Assistant', to: '/assistant', icon: Sparkles },
      {
        label: 'Analytics',
        to: '/analytics',
        icon: TrendingUp,
        permission: PERMISSIONS.ANALYTICS_VIEW_TEAM,
      },
    ],
  },
  {
    label: 'Admin',
    items: [
      { label: 'Audit Logs', to: '/audit', icon: ShieldCheck, permission: PERMISSIONS.AUDIT_READ },
      { label: 'Settings', to: '/settings', icon: Settings },
    ],
  },
];

interface SidebarProps {
  /** Invoked after navigating — lets the mobile sheet close itself. */
  onNavigate?: () => void;
}

/** Permission-aware navigation rail. Renders inside the fixed desktop aside and the mobile sheet. */
export function Sidebar({ onNavigate }: SidebarProps) {
  const { can } = usePermissions();

  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.permission || can(item.permission)),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-sidebar-border px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-violet-500 text-primary-foreground shadow-sm">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </div>
        <span className="text-base font-semibold tracking-tight text-sidebar-accent-foreground">
          WorkSphere
        </span>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-[11px] font-medium uppercase tracking-wider text-sidebar-foreground/60">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        isActive
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                          : 'text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
                      )
                    }
                  >
                    <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-sidebar-border px-5 py-4">
        <p className="text-xs text-sidebar-foreground/60">WorkSphere AI · v1.0</p>
      </div>
    </div>
  );
}
