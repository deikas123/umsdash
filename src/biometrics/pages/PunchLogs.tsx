import { useState } from 'react';
import { useBiometricLogs, useBiometricDevices } from '@/hr/hooks/useBiometricData';
import { useEmployees } from '@/hr/hooks/useSupabaseData';
import { Search, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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

  if (isLoading) return <div className="flex items-center justify-center py-12"><div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div>
      <div className="page-header flex items-center justify-between">
        <div>
          <h1 className="page-title">Punch Logs</h1>
          <p className="page-subtitle">Raw biometric punch events from all devices · {logs.length} records · {unsynced} unsynced</p>
        </div>
        {unsynced > 0 && (
          <div className="flex items-center gap-2 text-sm text-orange-600 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2">
            <AlertTriangle className="h-4 w-4" />
            {unsynced} punches not yet synced to attendance — go to Sync & Reconcile
          </div>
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
            {filtered.map(log => (
              <tr key={log.id} className="border-b last:border-0 hover:bg-muted/30">
                <td className="px-4 py-3 font-medium">{empName(log.employee_id) || <span className="text-muted-foreground italic">Unknown</span>}</td>
                <td className="px-4 py-3 font-mono text-muted-foreground">{log.zk_uid}</td>
                <td className="px-4 py-3">{devName(log.device_id)}</td>
                <td className="px-4 py-3 whitespace-nowrap">{format(new Date(log.punch_time), 'dd MMM yyyy HH:mm:ss')}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${log.punch_type === 'check_in' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'}`}>
                    {log.punch_type.replace('_', ' ')}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {log.synced_to_attendance
                    ? <CheckCircle2 className="h-4 w-4 text-success" />
                    : <AlertTriangle className="h-4 w-4 text-orange-500" />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <div className="text-center py-12 text-muted-foreground">No punch logs match your filters.</div>}
      </div>
    </div>
  );
}
