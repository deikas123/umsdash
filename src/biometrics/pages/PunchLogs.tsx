import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useBiometricLogs, useBiometricDevices } from '@/hr/hooks/useBiometricData';
import { useEmployees } from '@/hr/hooks/useSupabaseData';
import { Search, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TypePill, Shimmer } from '@/biometrics/components/bioMotion';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';

export default function PunchLogs() {
  const { data: logs = [], isLoading } = useBiometricLogs();
  const { data: devices = [] } = useBiometricDevices();
  const { data: employees = [] } = useEmployees();

  const [search, setSearch] = useState('');
  const [filterDevice, setFilterDevice] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [filterSynced, setFilterSynced] = useState('all');

  const devName = (id: string) => devices.find(d => d.id === id)?.name ?? '—';
  const empName = (id: string | null) => {
    if (!id) return null;
    const e = employees.find(x => x.id === id);
    return e ? `${e.first_name} ${e.last_name}` : null;
  };

  const filtered = logs.filter(l => {
    const name = empName(l.employee_id) || `UID ${l.zk_uid}`;
    const matchSearch = name.toLowerCase().includes(search.toLowerCase());
    const matchDevice = filterDevice === 'all' || l.device_id === filterDevice;
    const matchType   = filterType === 'all' || l.punch_type === filterType;
    const matchSynced = filterSynced === 'all' || (filterSynced === 'synced' && l.synced_to_attendance) || (filterSynced === 'unsynced' && !l.synced_to_attendance);
    return matchSearch && matchDevice && matchType && matchSynced;
  });

  const unsynced = logs.filter(l => !l.synced_to_attendance).length;

  if (isLoading) return (
    <div className="space-y-3">
      {[0, 1, 2, 3, 4, 5].map(i => <Shimmer key={i} className="h-12" />)}
    </div>
  );

  return (
    <div>
      <div className="page-header flex items-center justify-between">
        <div>
          <h1 className="page-title">Punch Logs</h1>
          <p className="page-subtitle">Raw biometric punch events from all devices · {logs.length} records · {unsynced} unsynced</p>
        </div>
        {unsynced > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex items-center gap-2 text-sm text-orange-600 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2"
          >
            <motion.span animate={{ rotate: [0, -12, 12, 0] }} transition={{ duration: 0.6, repeat: Infinity, repeatDelay: 2.4 }}>
              <AlertTriangle className="h-4 w-4" />
            </motion.span>
            {unsynced} punches not yet synced to attendance — go to Sync & Reconcile
          </motion.div>
        )}
      </div>

      <div className="flex gap-3 mb-6 flex-wrap">
        <div className="relative flex-1 min-w-[180px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search employee…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={filterDevice} onValueChange={setFilterDevice}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All Devices" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Devices</SelectItem>
            {devices.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="check_in">Check In</SelectItem>
            <SelectItem value="check_out">Check Out</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterSynced} onValueChange={setFilterSynced}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="synced">Synced</SelectItem>
            <SelectItem value="unsynced">Unsynced</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              {['Employee','ZK UID','Device','Punch Time','Type','Synced'].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {filtered.map((log, i) => (
                <motion.tr
                  key={log.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ delay: Math.min(i * 0.03, 0.4), duration: 0.25 }}
                  className="border-b last:border-0 hover:bg-muted/30"
                >
                  <td className="px-4 py-3 font-medium">{empName(log.employee_id) || <span className="text-muted-foreground italic">Unknown</span>}</td>
                  <td className="px-4 py-3 font-mono text-muted-foreground">{log.zk_uid}</td>
                  <td className="px-4 py-3">{devName(log.device_id)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{format(new Date(log.punch_time), 'dd MMM yyyy HH:mm:ss')}</td>
                  <td className="px-4 py-3"><TypePill type={log.punch_type} /></td>
                  <td className="px-4 py-3">
                    {log.synced_to_attendance
                      ? <CheckCircle2 className="h-4 w-4 text-success" />
                      : <motion.span animate={{ opacity: [1, 0.4, 1] }} transition={{ duration: 2, repeat: Infinity }} className="inline-block">
                          <AlertTriangle className="h-4 w-4 text-orange-500" />
                        </motion.span>}
                  </td>
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>
        {filtered.length === 0 && <div className="text-center py-12 text-muted-foreground">No punch logs match your filters.</div>}
      </div>
    </div>
  );
}
