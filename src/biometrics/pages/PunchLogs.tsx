import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useBiometricLogs, useBiometricDevices } from '@/hr/hooks/useBiometricData';
import { useEmployees } from '@/hr/hooks/useSupabaseData';
import { Search, AlertTriangle, CheckCircle2, RotateCcw, FileDown, FileSpreadsheet, FileText, ArrowUpDown } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format, subDays } from 'date-fns';
import { TypePill, Shimmer } from '@/biometrics/components/bioMotion';
import { exportCsv, exportExcel, exportPdf, Column } from '@/biometrics/lib/exporters';
import type { DbBiometricLog } from '@/hr/hooks/useBiometricData';
import { toast } from '@/hooks/use-toast';

type LogRow = DbBiometricLog & {
  employee_name: string;
  device_name: string;
};

export default function PunchLogs() {
  const { data: logs = [], isLoading, isFetching } = useBiometricLogs({ limit: 1000 });
  const { data: devices = [] } = useBiometricDevices();
  const { data: employees = [] } = useEmployees();

  const [search, setSearch] = useState('');
  const [filterDevice, setFilterDevice] = useState('all');
  const [filterEmployee, setFilterEmployee] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [filterSynced, setFilterSynced] = useState('all');
  const [dateFrom, setDateFrom] = useState(() => format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [sortDesc, setSortDesc] = useState(true);

  const empName = (id: string | null, zkUid: string) => {
    if (!id) return null;
    const e = employees.find(x => x.id === id);
    return e ? `${e.first_name} ${e.last_name}` : `UID ${zkUid}`;
  };
  const devName = (id: string) => devices.find(d => d.id === id)?.name ?? '—';

  const rows: LogRow[] = useMemo(() => logs
    .filter(l => {
      const t = l.punch_time.slice(0, 10);
      if (dateFrom && t < dateFrom) return false;
      if (dateTo && t > dateTo) return false;
      return true;
    })
    .map(l => ({ ...l, employee_name: empName(l.employee_id, l.zk_uid) ?? 'Unknown', device_name: devName(l.device_id) }))
    .sort((a, b) => sortDesc
      ? b.punch_time.localeCompare(a.punch_time)
      : a.punch_time.localeCompare(b.punch_time)), [logs, employees, devices, dateFrom, dateTo, sortDesc]);

  const filtered = useMemo(() => rows.filter(l => {
    const matchSearch = l.employee_name.toLowerCase().includes(search.toLowerCase())
      || l.zk_uid.toString().includes(search)
      || l.device_name.toLowerCase().includes(search.toLowerCase());
    const matchDevice = filterDevice === 'all' || l.device_id === filterDevice;
    const matchEmployee = filterEmployee === 'all' || l.employee_id === filterEmployee;
    const matchType = filterType === 'all' || l.punch_type === filterType;
    const matchSynced = filterSynced === 'all' || (filterSynced === 'synced' && l.synced_to_attendance) || (filterSynced === 'unsynced' && !l.synced_to_attendance);
    return matchSearch && matchDevice && matchEmployee && matchType && matchSynced;
  }), [rows, search, filterDevice, filterEmployee, filterType, filterSynced]);

  const unsynced = filtered.filter(l => !l.synced_to_attendance).length;

  const activeFilterCount = [
    filterDevice !== 'all', filterEmployee !== 'all', filterType !== 'all',
    filterSynced !== 'all', search !== '',
    dateFrom !== format(subDays(new Date(), 30), 'yyyy-MM-dd'), dateTo !== format(new Date(), 'yyyy-MM-dd'),
  ].filter(Boolean).length;

  const resetFilters = () => {
    setSearch(''); setFilterDevice('all'); setFilterEmployee('all');
    setFilterType('all'); setFilterSynced('all');
    setDateFrom(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
    setDateTo(format(new Date(), 'yyyy-MM-dd'));
  };

  const quickRange = (days: number) => {
    setDateFrom(format(subDays(new Date(), days), 'yyyy-MM-dd'));
    setDateTo(format(new Date(), 'yyyy-MM-dd'));
  };

  if (isLoading) return (
    <div className="space-y-3">
      {[0, 1, 2, 3, 4, 5].map(i => <Shimmer key={i} className="h-12" />)}
    </div>
  );

  /* ---------- export ---------- */

  const columns: Column<LogRow>[] = [
    { header: 'Employee',  key: 'employee_name' },
    { header: 'ZK UID',   key: 'zk_uid' },
    { header: 'Device',   key: 'device_name' },
    { header: 'Punch Time', key: 'punch_time', format: r => format(new Date(r.punch_time), 'dd MMM yyyy HH:mm:ss') },
    { header: 'Type',      key: 'punch_type', format: r => r.punch_type.replace('_', ' ') },
    { header: 'Synced',    key: 'synced_to_attendance', format: r => r.synced_to_attendance ? 'Yes' : 'No' },
  ];

  const doExport = (kind: 'csv' | 'xlsx' | 'pdf') => {
    if (filtered.length === 0) { toast({ title: 'Nothing to export', description: 'No rows match the current filters.' }); return; }
    const name = `punch-logs_${dateFrom}_to_${dateTo}`;
    if (kind === 'csv') exportCsv(filtered, columns, name);
    if (kind === 'xlsx') exportExcel(filtered, columns, name, 'Punch Logs');
    if (kind === 'pdf') exportPdf(filtered, columns, name, {
      title: 'Punch Logs',
      subtitle: `${dateFrom} to ${dateTo} · ${filtered.length} records`,
      summary: [
        ['Records', String(filtered.length)],
        ['Check-ins', String(filtered.filter(l => l.punch_type === 'check_in').length)],
        ['Check-outs', String(filtered.filter(l => l.punch_type === 'check_out').length)],
        ['Unsynced', String(unsynced)],
      ],
    });
    toast({ title: `Exported ${filtered.length} rows`, description: `${kind.toUpperCase()} file downloaded.` });
  };

  return (
    <div>
      <div className="page-header flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="page-title">Punch Logs</h1>
          <p className="page-subtitle">Raw biometric punch events from all devices · {filtered.length} of {rows.length} records · {unsynced} unsynced</p>
        </div>
        <div className="flex items-center gap-2">
          {unsynced > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-2 text-sm text-orange-600 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2"
            >
              <motion.span animate={{ rotate: [0, -12, 12, 0] }} transition={{ duration: 0.6, repeat: Infinity, repeatDelay: 2.4 }}>
                <AlertTriangle className="h-4 w-4" />
              </motion.span>
              {unsynced} not synced
            </motion.div>
          )}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2" disabled={filtered.length === 0}>
                <FileDown className="h-4 w-4" />Export
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-44 p-2" align="end">
              <button onClick={() => doExport('csv')}  className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted"><FileText className="h-4 w-4 text-teal-600" />CSV</button>
              <button onClick={() => doExport('xlsx')} className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted"><FileSpreadsheet className="h-4 w-4 text-emerald-600" />Excel (.xlsx)</button>
              <button onClick={() => doExport('pdf')} className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted"><FileDown className="h-4 w-4 text-red-500" />PDF report</button>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Filter bar */}
      <div className="bg-card border rounded-xl p-4 shadow-sm mb-6 space-y-3">
        <div className="flex gap-3 flex-wrap items-center">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search employee, UID, device…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={filterEmployee} onValueChange={setFilterEmployee}>
            <SelectTrigger className="w-48"><SelectValue placeholder="All Employees" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Employees</SelectItem>
              {employees.map(e => <SelectItem key={e.id} value={e.id}>{e.first_name} {e.last_name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterDevice} onValueChange={setFilterDevice}>
            <SelectTrigger className="w-44"><SelectValue placeholder="All Devices" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Devices</SelectItem>
              {devices.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="check_in">Check In</SelectItem>
              <SelectItem value="check_out">Check Out</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterSynced} onValueChange={setFilterSynced}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="synced">Synced</SelectItem>
              <SelectItem value="unsynced">Unsynced</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline" size="sm" className="gap-2"
            onClick={() => setSortDesc(d => !d)}
            title="Toggle sort order"
          >
            <ArrowUpDown className={`h-4 w-4 transition-transform ${sortDesc ? '' : 'rotate-180'}`} />
            {sortDesc ? 'Newest first' : 'Oldest first'}
          </Button>
          {isFetching && <span className="h-3 w-3 rounded-full border-2 border-primary border-t-transparent animate-spin" title="Refreshing" />}
        </div>

        <div className="flex gap-3 flex-wrap items-end">
          <div>
            <label className="text-xs text-muted-foreground block mb-1">From date</label>
            <Input type="date" value={dateFrom} max={dateTo} onChange={e => setDateFrom(e.target.value)} className="w-40" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1">To date</label>
            <Input type="date" value={dateTo} min={dateFrom} onChange={e => setDateTo(e.target.value)} className="w-40" />
          </div>
          <div className="flex gap-1.5 pb-0.5">
            {[
              ['Today', 0], ['7 days', 6], ['30 days', 29], ['90 days', 89],
            ].map(([label, days]) => (
              <button
                key={label as string}
                onClick={() => quickRange(days as number)}
                className="text-xs px-2.5 py-1.5 rounded-full border hover:bg-muted hover:border-primary/40 transition-colors"
              >
                {label as string}
              </button>
            ))}
          </div>
          {activeFilterCount > 0 && (
            <motion.button
              initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
              onClick={resetFilters}
              className="flex items-center gap-1.5 text-xs text-destructive border border-destructive/30 hover:bg-destructive/10 rounded-full px-2.5 py-1.5 transition-colors"
            >
              <RotateCcw className="h-3 w-3" />Clear {activeFilterCount} filter{activeFilterCount > 1 ? 's' : ''}
            </motion.button>
          )}
        </div>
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
              {filtered.slice(0, 300).map((log, i) => (
                <motion.tr
                  key={log.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ delay: Math.min(i * 0.02, 0.3), duration: 0.22 }}
                  className="border-b last:border-0 hover:bg-muted/30"
                >
                  <td className="px-4 py-3 font-medium">{log.employee_name === 'Unknown' ? <span className="text-muted-foreground italic">Unknown</span> : log.employee_name}</td>
                  <td className="px-4 py-3 font-mono text-muted-foreground">{log.zk_uid}</td>
                  <td className="px-4 py-3">{log.device_name}</td>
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
        {filtered.length > 300 && (
          <div className="text-center text-xs text-muted-foreground py-2 border-t">
            Showing first 300 of {filtered.length} rows — export to see all.
          </div>
        )}
        {filtered.length === 0 && <div className="text-center py-12 text-muted-foreground">No punch logs match your filters.</div>}
      </div>
    </div>
  );
}
