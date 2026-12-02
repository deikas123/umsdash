import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard, Fingerprint, Clock, Users, CalendarDays,
  RefreshCw, FileBarChart, Settings, ArrowLeft, ChevronLeft, ChevronRight, LogOut,
  AlertTriangle,
} from 'lucide-react';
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

export default function BioSidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path: string) =>
    path === '/biometrics'
      ? location.pathname === '/biometrics' || location.pathname === '/biometrics/'
      : location.pathname.startsWith(path);

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 64 : 256 }}
      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      className="fixed left-0 top-0 h-screen flex flex-col overflow-hidden z-50"
      style={{ background: 'hsl(var(--sidebar-background))', color: 'hsl(var(--sidebar-foreground))' }}
    >
      {/* teal accent edge */}
      <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-gradient-to-b from-emerald-400/70 via-teal-600/60 to-transparent" />

      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-5 border-b shrink-0" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
        <motion.img
          src={umsLogo}
          alt="UMS"
          className="h-8 w-8 rounded object-contain flex-shrink-0"
          whileHover={{ rotate: [0, -6, 6, 0], scale: 1.08 }}
          transition={{ duration: 0.4 }}
        />
        <AnimatePresence>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.18 }}
              className="flex items-center flex-1 min-w-0"
            >
              <div className="flex flex-col flex-1 min-w-0">
                <span className="text-sm font-bold truncate" style={{ color: 'hsl(var(--sidebar-primary-foreground))' }}>Biometrics</span>
                <span className="text-xs truncate" style={{ color: 'hsl(var(--sidebar-foreground) / 0.6)' }}>Attendance & Access</span>
              </div>
              <button
                onClick={() => navigate('/')}
                title="Back to Hub"
                className="flex-shrink-0 flex items-center gap-1 text-[10px] font-medium px-1.5 py-1 rounded transition-colors"
                style={{ color: 'hsl(var(--sidebar-foreground) / 0.6)' }}
              >
                <ArrowLeft className="h-3 w-3" /> Hub
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-3 overflow-y-auto overflow-x-hidden">
        {sections.map((section, si) => (
          <motion.div
            key={section.label}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: si * 0.06, duration: 0.3 }}
            className="mb-1"
          >
            <AnimatePresence>
              {!collapsed && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="px-4 pt-3 pb-1 text-[10px] font-semibold tracking-widest uppercase"
                  style={{ color: 'hsl(var(--sidebar-foreground) / 0.5)' }}
                >
                  {section.label}
                </motion.p>
              )}
            </AnimatePresence>
            <ul className="space-y-0.5 px-2">
              {section.items.map((item, ii) => {
                const active = isActive(item.path);
                return (
                  <motion.li
                    key={item.path}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: si * 0.06 + ii * 0.04, duration: 0.25 }}
                  >
                    <NavLink
                      to={item.path}
                      title={collapsed ? item.label : undefined}
                      className="relative flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors"
                      style={{ color: active ? 'hsl(var(--sidebar-primary-foreground))' : 'hsl(var(--sidebar-foreground))' }}
                    >
                      {active && (
                        <motion.span
                          layoutId="bio-nav-pill"
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                          className="absolute inset-0 rounded-md"
                          style={{ background: 'hsl(var(--sidebar-primary))' }}
                        />
                      )}
                      <motion.span
                        className="relative flex-shrink-0"
                        whileHover={{ scale: 1.15 }}
                        whileTap={{ scale: 0.9 }}
                      >
                        <item.icon className={`h-4 w-4 transition-colors ${active ? 'text-white' : ''}`} />
                      </motion.span>
                      {!collapsed && (
                        <motion.span
                          className="relative truncate"
                          animate={{ opacity: 1 }}
                        >
                          {item.label}
                        </motion.span>
                      )}
                    </NavLink>
                  </motion.li>
                );
              })}
            </ul>
          </motion.div>
        ))}
      </nav>

      {/* Footer */}
      <AnimatePresence>
        {!collapsed && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="px-4 py-3 border-t shrink-0"
            style={{ borderColor: 'hsl(var(--sidebar-border))' }}
          >
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-full bg-[hsl(var(--sidebar-primary))] flex items-center justify-center text-xs font-bold text-[hsl(var(--sidebar-primary-foreground))]">
                {(user?.email || '??').slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate">{user?.user_metadata?.full_name || user?.email}</p>
                <p className="text-[10px] truncate" style={{ color: 'hsl(var(--sidebar-foreground) / 0.5)' }}>{user?.email}</p>
              </div>
              <motion.button
                onClick={signOut}
                whileHover={{ scale: 1.15, rotate: 8 }}
                whileTap={{ scale: 0.85 }}
                className="p-1 transition-colors"
                style={{ color: 'hsl(var(--sidebar-foreground) / 0.5)' }}
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapse toggle */}
      <motion.button
        onClick={onToggle}
        whileHover={{ scale: 1.15 }}
        whileTap={{ scale: 0.9 }}
        className="absolute -right-3 top-20 h-6 w-6 rounded-full bg-[hsl(var(--sidebar-primary))] text-[hsl(var(--sidebar-primary-foreground))] flex items-center justify-center shadow-md z-10"
      >
        <AnimatePresence mode="wait">
          <motion.span
            key={collapsed ? 'r' : 'l'}
            initial={{ opacity: 0, rotate: -90 }}
            animate={{ opacity: 1, rotate: 0 }}
            exit={{ opacity: 0, rotate: 90 }}
            transition={{ duration: 0.15 }}
          >
            {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    </motion.aside>
  );
}
