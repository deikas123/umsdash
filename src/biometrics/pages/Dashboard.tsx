import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Fingerprint, Clock, Users, RefreshCw, ArrowUpRight, ScanLine } from 'lucide-react';
import {
  useBiometricDevices, useBiometricLogs, useShiftDefinitions,
} from '@/hr/hooks/useBiometricData';
import { useEmployees } from '@/hr/hooks/useSupabaseData';
import { formatDistanceToNow } from 'date-fns';
import { CountUp, LiveDot, Stagger, StaggerItem, TypePill, PageSkeleton } from '@/biometrics/components/bioMotion';

export default function BioDashboard() {
  const navigate = useNavigate();
  const { data: devices = [], isLoading } = useBiometricDevices();
  const { data: logs = [], isLoading: logsLoading } = useBiometricLogs();
  const { data: shifts = [] } = useShiftDefinitions();
  const { data: employees = [] } = useEmployees();

  const activeDevices  = devices.filter(d => d.is_active).length;
  const offlineDevices = devices.filter(d => !d.is_active).length;
  const unsynced       = logs.filter(l => !l.synced_to_attendance).length;
  const todayLogs      = logs.filter(l => new Date(l.punch_time).toDateString() === new Date().toDateString()).length;
  const enrolledEmps   = employees.filter(e => (e as any).zk_uid != null).length;

  const recentLogs = logs.slice(0, 8);

  const stats = [
    { label: 'Active Devices',    value: activeDevices, sub: `${offlineDevices} inactive`,            icon: Fingerprint, color: 'from-teal-500/15 to-emerald-500/5',     ring: 'hsl(168 84% 36%)', path: '/biometrics/devices' },
    { label: 'Punches Today',     value: todayLogs,     sub: 'check-ins & outs',                      icon: Clock,       color: 'from-blue-500/15 to-sky-500/5',         ring: 'hsl(217 91% 60%)', path: '/biometrics/logs' },
    { label: 'Unsynced Logs',    value: unsynced,      sub: unsynced > 0 ? 'needs reconciliation' : 'all clear', icon: RefreshCw, color: unsynced > 0 ? 'from-orange-500/15 to-amber-500/5' : 'from-emerald-500/15 to-green-500/5', ring: unsynced > 0 ? 'hsl(27 96% 53%)' : 'hsl(152 66% 40%)', path: '/biometrics/sync' },
    { label: 'Enrolled Employees', value: enrolledEmps, sub: `of ${employees.length} total`,          icon: Users,       color: 'from-purple-500/15 to-violet-500/5',   ring: 'hsl(262 83% 66%)', path: '/biometrics/enrolment' },
  ];

  if (isLoading || logsLoading) return <PageSkeleton />;

  return (
    <div>
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="page-header flex items-end justify-between"
      >
        <div>
          <h1 className="page-title flex items-center gap-3">
            <motion.span
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 3, repeat: Infinity }}
              className="inline-flex"
            >
              <ScanLine className="h-6 w-6 text-teal-600" />
            </motion.span>
            Biometrics Dashboard
          </h1>
          <p className="page-subtitle">ZKTeco device management, punch logs, and attendance reconciliation</p>
        </div>
        <div className="hidden md:flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-full px-3 py-1.5 border">
          <LiveDot online={activeDevices > 0} />
          {activeDevices > 0 ? `${activeDevices} device${activeDevices > 1 ? 's' : ''} online` : 'All devices offline'}
        </div>
      </motion.div>

      {/* KPI cards */}
      <Stagger className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {stats.map(s => (
          <StaggerItem key={s.label}>
            <motion.div whileHover={{ y: -4, scale: 1.02 }} whileTap={{ scale: 0.98 }} transition={{ type: 'spring', stiffness: 350, damping: 22 }}>
              <Card
                className="cursor-pointer overflow-hidden group relative"
                onClick={() => navigate(s.path)}
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${s.color} opacity-60 group-hover:opacity-100 transition-opacity`} />
                <div className="absolute inset-x-0 top-0 h-1" style={{ background: s.ring, opacity: 0.8 }} />
                <CardContent className="relative p-5">
                  <div className="flex items-start justify-between">
                    <motion.div
                      whileHover={{ rotate: 8, scale: 1.12 }}
                      className="rounded-lg p-2 bg-background/70 backdrop-blur-sm"
                      style={{ color: s.ring }}
                    >
                      <s.icon className="h-5 w-5" />
                    </motion.div>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground opacity-0 -translate-x-1 translate-y-1 group-hover:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0 transition-all" />
                  </div>
                  <p className="text-3xl font-bold mt-3 tabular-nums">
                    <CountUp value={s.value} />
                  </p>
                  <p className="text-xs font-medium text-foreground mt-1">{s.label}</p>
                  <p className="text-xs text-muted-foreground">{s.sub}</p>
                </CardContent>
              </Card>
            </motion.div>
          </StaggerItem>
        ))}
      </Stagger>

      <Stagger className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Device status */}
        <StaggerItem>
          <Card className="h-full">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Fingerprint className="h-4 w-4 text-teal-600" />
                Registered Devices
                <span className="ml-auto text-xs font-normal text-muted-foreground">{devices.length} total</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {devices.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  className="text-sm text-muted-foreground px-6 pb-6"
                >
                  No devices registered yet.{' '}
                  <button onClick={() => navigate('/biometrics/devices')} className="text-primary underline">Add one</button>.
                </motion.div>
              ) : (
                <ul>
                  {devices.map((d, i) => (
                    <motion.li
                      key={d.id}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.3 + i * 0.07, duration: 0.3 }}
                      whileHover={{ x: 4, backgroundColor: 'hsl(var(--muted) / 0.5)' }}
                      className="flex items-center gap-3 border-t first:border-t-0 px-5 py-3"
                    >
                      <LiveDot online={d.is_active} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{d.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{d.site} · <span className="font-mono">{d.ip_address}:{d.port}</span></p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs text-muted-foreground">
                          {d.last_sync ? `Synced ${formatDistanceToNow(new Date(d.last_sync), { addSuffix: true })}` : 'Never synced'}
                        </p>
                      </div>
                    </motion.li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </StaggerItem>

        {/* Recent punches — animated feed */}
        <StaggerItem>
          <Card className="h-full">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600" />
                Recent Punches
                <span className="ml-auto flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
                  <motion.span
                    animate={{ opacity: [1, 0.3, 1] }}
                    transition={{ duration: 1.8, repeat: Infinity }}
                    className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                  />
                  live feed
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {recentLogs.length === 0 ? (
                <p className="text-sm text-muted-foreground px-6 pb-6">No punch logs yet.</p>
              ) : (
                <ul>
                  {recentLogs.map((log, i) => {
                    const emp = employees.find(e => e.id === log.employee_id);
                    return (
                      <motion.li
                        key={log.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.35 + i * 0.06, type: 'spring', stiffness: 260, damping: 24 }}
                        className="flex items-center gap-3 border-t first:border-t-0 px-5 py-3 hover:bg-muted/30 transition-colors"
                      >
                        <div className="h-8 w-8 rounded-full bg-gradient-to-br from-teal-500/20 to-blue-500/20 border border-teal-500/20 flex items-center justify-center text-[10px] font-bold text-teal-700 shrink-0">
                          {emp ? `${emp.first_name[0]}${emp.last_name[0]}`.toUpperCase() : '?'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{emp ? `${emp.first_name} ${emp.last_name}` : `UID ${log.zk_uid}`}</p>
                          <p className="text-xs text-muted-foreground">{new Date(log.punch_time).toLocaleString()}</p>
                        </div>
                        <TypePill type={log.punch_type} />
                        <span className="w-4 shrink-0">
                          {!log.synced_to_attendance && (
                            <motion.span
                              animate={{ opacity: [1, 0.4, 1] }}
                              transition={{ duration: 2, repeat: Infinity }}
                              title="Not yet synced to attendance"
                              className="inline-block h-2 w-2 rounded-full bg-orange-500"
                            />
                          )}
                        </span>
                      </motion.li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </StaggerItem>
      </Stagger>
    </div>
  );
}
