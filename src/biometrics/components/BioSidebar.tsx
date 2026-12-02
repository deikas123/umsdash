import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Fingerprint, Clock, Users, CalendarDays,
  RefreshCw, FileBarChart, Settings, ArrowLeft, ChevronLeft, ChevronRight, LogOut,
  AlertTriangle,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import umsLogo from '@/assets/ums-logo.png';

const sections = [
  {
    label: 'OVERVIEW',
    items: [{ path: '/biometrics', icon: LayoutDashboard, label: 'Dashboard' }],
  },
  {
    label: 'DEVICES',
    items: [
      { path: '/biometrics/devices',   icon: Fingerprint, label: 'Devices' },
      { path: '/biometrics/enrolment', icon: Users,       label: 'Enrolment' },
    ],
  },
  {
    label: 'ATTENDANCE',
    items: [
      { path: '/biometrics/logs',    icon: Clock,        label: 'Punch Logs' },
      { path: '/biometrics/missing', icon: AlertTriangle, label: 'Missing Punches' },
      { path: '/biometrics/sync',    icon: RefreshCw,    label: 'Sync & Reconcile' },
      { path: '/biometrics/shifts',  icon: CalendarDays, label: 'Shifts' },
    ],
  },
  {
    label: 'REPORTS',
    items: [
      { path: '/biometrics/reports', icon: FileBarChart, label: 'Reports' },
    ],
  },
  {
    label: 'SETTINGS',
    items: [
      { path: '/biometrics/settings', icon: Settings, label: 'Settings' },
    ],
  },
];

export default function BioSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <aside
      className={`fixed left-0 top-0 h-screen flex flex-col transition-all duration-300 z-50 ${collapsed ? 'w-16' : 'w-64'}`}
      style={{ background: 'hsl(var(--sidebar-background))', color: 'hsl(var(--sidebar-foreground))' }}
    >
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-5 border-b" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
        <img src={umsLogo} alt="UMS" className="h-8 w-auto flex-shrink-0" />
        {!collapsed && (
          <>
            <div className="flex flex-col flex-1 min-w-0">
              <span className="text-sm font-bold" style={{ color: 'hsl(var(--sidebar-primary-foreground))' }}>Biometrics</span>
              <span className="text-xs" style={{ color: 'hsl(var(--sidebar-foreground) / 0.6)' }}>Attendance & Access</span>
            </div>
            <button
              onClick={() => navigate('/')}
              title="Back to Hub"
              className="flex-shrink-0 flex items-center gap-1 text-[10px] font-medium px-1.5 py-1 rounded transition-colors"
              style={{ color: 'hsl(var(--sidebar-foreground) / 0.6)' }}
            >
              <ArrowLeft className="h-3 w-3" /> Hub
            </button>
          </>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 py-3 overflow-y-auto">
        {sections.map(section => (
          <div key={section.label} className="mb-1">
            {!collapsed && (
              <p className="px-4 pt-3 pb-1 text-[10px] font-semibold tracking-widest uppercase"
                style={{ color: 'hsl(var(--sidebar-foreground) / 0.5)' }}>
                {section.label}
              </p>
            )}
            <ul className="space-y-0.5 px-2">
              {section.items.map(item => {
                const isActive = item.path === '/biometrics'
                  ? location.pathname === '/biometrics' || location.pathname === '/biometrics/'
                  : location.pathname.startsWith(item.path);
                return (
                  <li key={item.path}>
                    <NavLink
                      to={item.path}
                      title={collapsed ? item.label : undefined}
                      className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[hsl(var(--sidebar-primary))] text-[hsl(var(--sidebar-primary-foreground))]'
                          : 'text-[hsl(var(--sidebar-foreground))] hover:bg-[hsl(var(--sidebar-accent))] hover:text-[hsl(var(--sidebar-accent-foreground))]'
                      }`}
                    >
                      <item.icon className="h-4 w-4 flex-shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer */}
      {!collapsed && (
        <div className="px-4 py-3 border-t" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-full bg-[hsl(var(--sidebar-primary))] flex items-center justify-center text-xs font-bold text-[hsl(var(--sidebar-primary-foreground))]">
              {(user?.email || '??').slice(0, 2).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate">{user?.user_metadata?.full_name || user?.email}</p>
              <p className="text-[10px] truncate" style={{ color: 'hsl(var(--sidebar-foreground) / 0.5)' }}>{user?.email}</p>
            </div>
            <button onClick={signOut} className="p-1 transition-colors" style={{ color: 'hsl(var(--sidebar-foreground) / 0.5)' }} title="Sign out">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Collapse toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-20 h-6 w-6 rounded-full bg-[hsl(var(--sidebar-primary))] text-[hsl(var(--sidebar-primary-foreground))] flex items-center justify-center shadow-md hover:scale-110 transition-transform"
      >
        {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
      </button>
    </aside>
  );
}
