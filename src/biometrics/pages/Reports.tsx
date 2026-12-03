import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useBiometricLogs, useBiometricDevices } from '@/hr/hooks/useBiometricData';
import { useEmployees } from '@/hr/hooks/useSupabaseData';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, LineChart, Line, CartesianGrid } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Download, FileSpreadsheet, FileText, CalendarRange, Users, Clock, Zap, RotateCcw } from 'lucide-react';
import { format, subDays, eachDayOfInterval, parseISO } from 'date-fns';
import { CountUp, Stagger, StaggerItem, Shimmer } from '@/biometrics/components/bioMotion';
import { exportCsv, exportExcel, exportPdf, Column } from '@/biometrics/lib/exporters';
import { toast } from '@/hooks/use-toast';

type Mode = '7d' | '30d' | '90d' | 'month' | 'custom';

export default function BioReports() {
  const [mode, setMode] = useState<Mode>('30d');
  const [customFrom, setCustomFrom] = useState(() => format(subDays(new Date(), 14), 'yyyy-MM-dd'));
  const [customTo, setCustomTo] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [viewMonth, setViewMonth] = useState(() => format(new Date(), 'yyyy-MM'));

  const [filterEmployee, setFilterEmployee] = useState('all');
  const [filterDevice, setFilterDevice] = useState('all');
  const [filterType, setFilterType] = useState('all');

  const { data: employees = [] } = useEmployees();
  const { data: devices = [] } = useBiometricDevices();

  const { from, to } = useMemo(() => {
    const today = new Date();
    if (mode === 'month') {
      const m = viewMonth + '-01';
      const end = new Date(new Date(m + 'T12:00:00').getFullYear(), new Date(m + 'T12:00:00').getMonth() + 1, 0);
      return { from: format(parseISO(m), 'yyyy-MM-dd'), to: format(end, 'yyyy-MM-dd') };
    }
    if (mode === 'custom') return { from: customFrom, to: customTo };
    const days = mode === '7d' ? 6 : mode === '30d' ? 29 : 89;
    return { from: format(subDays(today, days), 'yyyy-MM-dd'), to: format(today, 'yyyy-MM-dd') };
  }, [mode, viewMonth, customFrom, customTo]);

  const { data: logs = [], isLoading } = useBiometricLogs({ dateFrom: from, dateTo: to, limit: 5000 });

  const rangeDays = useMemo(() => eachDayOfInterval({ start: parseISO(from), end: parseISO(to) }), [from, to]);

  const filtered = useMemo(() => logs.filter(l => {
    if (filterEmployee !== 'all' && l.employee_id !== filterEmployee) return false;
    if (filterDevice !== 'all' && l.device_id !== filterDevice) return false;
    if (filterType !== 'all' && l.punch_type !== filterType) return false;
    return true;
  }), [logs, filterEmployee, filterDevice, filterType]);

  const empName = (id: string | null) => {
    const e = employees.find(x => x.id === id);
    return e ? `${e.first_name} ${e.last_name}` : null;
  };
  const devName = (id: string) => devices.find(d => d.id === id)?.name ?? '—';

  /* ---------- aggregations ---------- */

  const checkIns  = filtered.filter(l => l.punch_type === 'check_in');
  const checkOuts = filtered.filter(l => l.punch_type === 'check_out');
  const unsynced  = filtered.filter(l => !l.synced_to_attendance);

  const perDayData = useMemo(() => rangeDays.map(d => {
    const ds = format(d, 'yyyy-MM-dd');
    const day = filtered.filter(l => l.punch_time.slice(0, 10) === ds);
    return {
      date: format(d, rangeDays.length > 40 ? 'd' : 'dd MMM'),
      checkins: day.filter(l => l.punch_type === 'check_in').length,
      checkouts: day.filter(l => l.punch_type === 'check_out').length,
    };
  }), [filtered, rangeDays]);

  const hourlyData = useMemo(() => {
    const buckets = Array.from({ length: 24 }, (_, h) => ({ hour: `${String(h).padStart(2, '0')}:00`, punches: 0 }));
    filtered.forEach(l => { buckets[new Date(l.punch_time).getHours()].punches++; });
    return buckets;
  }, [filtered]);

  const deviceData = useMemo(() => devices.map(d => ({
    name: d.name,
    site: d.site,
    total: filtered.filter(l => l.device_id === d.id).length,
  })).sort((a, b) => b.total - a.total), [devices, filtered]);

  const empSummary = useMemo(() => employees.map(emp => {
    const empLogs = filtered.filter(l => l.employee_id === emp.id);
    const daysPresent = new Set(empLogs.map(l => l.punch_time.slice(0, 10))).size;
    return {
      id: emp.id,
      name: `${emp.first_name} ${emp.last_name}`,
      staffNumber: emp.staff_number,
      checkIns: empLogs.filter(l => l.punch_type === 'check_in').length,
      checkOuts: empLogs.filter(l => l.punch_type === 'check_out').length,
      total: empLogs.length,
      daysPresent,
      coverage: rangeDays.length > 0 ? Math.round((daysPresent / rangeDays.length) * 100) : 0,
    };
  }).filter(e => e.total > 0).sort((a, b) => b.total - a.total), [employees, filtered, rangeDays]);

  const pieData = [
    { name: 'Check-ins', value: checkIns.length },
    { name: 'Check-outs', value: checkOuts.length },
  ].filter(d => d.value > 0);
  const PIE_COLORS = ['hsl(168 84% 36%)', 'hsl(217 91% 60%)'];

  const peakHour = hourlyData.reduce((a, b) => (b.punches > a.punches ? b : a), hourlyData[0]);

  /* ---------- export ---------- */

  const empColumns: Column<(typeof empSummary)[number]>[] = [
    { header: 'Employee',  key: 'name' },
    { header: 'Staff #',  key: 'staffNumber' },
    { header: 'Check-ins',  key: 'checkIns' },
    { header: 'Check-outs', key: 'checkOuts' },
    { header: 'Days Present', key: 'daysPresent' },
    { header: 'Coverage %', key: 'coverage' },
    { header: 'Total Punches', key: 'total' },
  ];

  const logColumns: Column<(typeof filtered)[number] & { employee_name: string; device_name: string }>[] = [
    { header: 'Employee', key: 'employee_name' },
    { header: 'ZK UID', key: 'zk_uid' },
    { header: 'Device', key: 'device_name' },
    { header: 'Punch Time', key: 'punch_time', format: r => format(new Date(r.punch_time), 'dd MMM yyyy HH:mm:ss') },
    { header: 'Type', key: 'punch_type', format: r => r.punch_type.replace('_', ' ') },
    { header: 'Synced', key: 'synced_to_attendance', format: r => r.synced_to_attendance ? 'Yes' : 'No' },
  ];

  const summaryPairs: [string, string][] = [
    ['Total Punches', String(filtered.length)],
    ['Check-ins', String(checkIns.length)],
    ['Check-outs', String(checkOuts.length)],
    ['Unsynced', String(unsynced.length)],
    ['Days in Range', String(rangeDays.length)],
    ['Employees Active', String(empSummary.length)],
  ];

  const fileBase = `biometric-report_${from}_to_${to}`;

  const doExport = (kind: 'csv' | 'xlsx' | 'pdf') => {
    if (filtered.length === 0) { toast({ title: 'Nothing to export', description: 'No data in the selected range.' }); return; }
    if (kind === 'csv') exportCsv(empSummary, empColumns, fileBase);
    if (kind === 'xlsx') {
      exportExcel(empSummary, empColumns, fileBase, 'Employee Summary');
      // also a second file with raw logs is verbose; keep one workbook but note we could add sheet — do it properly:
      // (xlsx writeFile handles one call per book; export raw logs separately below via second action)
    }
    if (kind === 'pdf') {
      exportPdf(empSummary, empColumns, fileBase, {
        title: 'Biometric Attendance Report',
        subtitle: `${format(parseISO(from), 'd MMM yyyy')} – ${format(parseISO(to), 'd MMM yyyy')} · UMS Kenya Biometrics`,
        summary: summaryPairs,
      });
    }
    toast({ title: `Report exported (${filtered.length} punches analysed)`, description: `${kind.toUpperCase()} file downloaded.` });
  };

  const doExportRaw = (kind: 'csv' | 'xlsx' | 'pdf') => {
    if (filtered.length === 0) { toast({ title: 'Nothing to export' }); return; }
    const rows = filtered.map(l => ({
      ...l,
      employee_name: empName(l.employee_id) ?? 'Unknown',
      device_name: devName(l.device_id),
    }));
    if (kind === 'csv') exportCsv(rows, logColumns, `${fileBase}_raw-logs`);
    if (kind === 'xlsx') exportExcel(rows, logColumns, `${fileBase}_raw-logs`, 'Raw Logs');
    if (kind === 'pdf') exportPdf(rows.slice(0, 500), logColumns, `${fileBase}_raw-logs`, {
      title: 'Raw Punch Logs',
      subtitle: `${format(parseISO(from), 'd MMM yyyy')} – ${format(parseISO(to), 'd MMM yyyy')} · ${rows.length} records${rows.length > 500 ? ' (first 500 shown)' : ''}`,
    });
    toast({ title: `Raw logs exported (${rows.length} rows)` });
  };

  const clearFilters = () => { setFilterEmployee('all'); setFilterDevice('all'); setFilterType('all'); };

  const modes: [Mode, string][] = [['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['90d', 'Last 90 days'], ['month', 'By month'], ['custom', 'Custom range']];

  if (isLoading) return (
    <div className="space-y-6">
      <Shimmer className="h-8 w-64" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">{[0, 1, 2, 3].map(i => <Shimmer key={i} className="h-24" />)}</div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6"><Shimmer className="h-56" /><Shimmer className="h-56" /></div>
    </div>
  );

  return (
    <div>
      <div className="page-header flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="page-title">Biometric Reports</h1>
          <p className="page-subtitle">Punch activity summary and attendance analytics · {format(parseISO(from), 'd MMM')} – {format(parseISO(to), 'd MMM yyyy')}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-2" onClick={() => doExport('xlsx')} disabled={!filtered.length}>
            <FileSpreadsheet className="h-4 w-4" />Excel
          </Button>
          <Button variant="outline" size="sm" className="gap-2" onClick={() => doExport('csv')} disabled={!filtered.length}>
            <FileText className="h-4 w-4" />CSV
          </Button>
          <Button size="sm" className="gap-2" onClick={() => doExport('pdf')} disabled={!filtered.length}>
            <Download className="h-4 w-4" />PDF Report
          </Button>
        </div>
      </div>

      {/* Range + filters */}
      <Card className="mb-6">
        <CardContent className="p-4 space-y-3">
          <div className="flex gap-3 flex-wrap items-end">
            <div className="flex rounded-lg border overflow-hidden">
              {modes.map(([m, label]) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`relative px-3 py-2 text-xs font-medium transition-colors ${mode === m ? 'text-white' : 'text-muted-foreground hover:bg-muted'}`}
                >
                  {mode === m && <motion.span layoutId="report-mode-pill" className="absolute inset-0 bg-teal-600" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>

            {mode === 'month' && (
              <Select value={viewMonth} onValueChange={setViewMonth}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(() => { const ms: string[] = []; for (let i = 0; i < 12; i++) { const d = new Date(); d.setMonth(d.getMonth() - i); ms.push(format(d, 'yyyy-MM')); } return ms; })().map(m =>
                    <SelectItem key={m} value={m}>{format(new Date(m + '-15'), 'MMMM yyyy')}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            )}
            {mode === 'custom' && (
              <>
                <div>
                  <label className="text-xs text-muted-foreground block mb-1">From</label>
                  <Input type="date" value={customFrom} max={customTo} onChange={e => setCustomFrom(e.target.value)} className="w-40" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground block mb-1">To</label>
                  <Input type="date" value={customTo} min={customFrom} onChange={e => setCustomTo(e.target.value)} className="w-40" />
                </div>
              </>
            )}

            <Select value={filterEmployee} onValueChange={setFilterEmployee}>
              <SelectTrigger className="w-44"><SelectValue placeholder="All Employees" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Employees</SelectItem>
                {employees.map(e => <SelectItem key={e.id} value={e.id}>{e.first_name} {e.last_name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterDevice} onValueChange={setFilterDevice}>
              <SelectTrigger className="w-40"><SelectValue placeholder="All Devices" /></SelectTrigger>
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
            {(filterEmployee !== 'all' || filterDevice !== 'all' || filterType !== 'all') && (
              <Button variant="ghost" size="sm" className="gap-1.5 text-destructive" onClick={clearFilters}>
                <RotateCcw className="h-3.5 w-3.5" />Clear
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* KPIs */}
      <Stagger className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Total Punches', value: filtered.length, sub: `${rangeDays.length}-day range`, icon: Zap,   color: 'text-teal-600' },
          { label: 'Check-ins', value: checkIns.length, sub: 'entries',               icon: Clock,  color: 'text-green-600' },
          { label: 'Check-outs', value: checkOuts.length, sub: 'exits',                icon: Clock,  color: 'text-blue-600' },
          { label: 'Employees Active', value: empSummary.length, sub: `${unsynced.length} unsynced`, icon: Users,  color: 'text-purple-600' },
        ].map(s => (
          <StaggerItem key={s.label}>
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center gap-2 mb-2"><s.icon className={`h-4 w-4 ${s.color}`} /><p className="text-xs font-medium text-foreground">{s.label}</p></div>
                <p className="text-3xl font-bold tabular-nums"><CountUp value={s.value} /></p>
                <p className="text-xs text-muted-foreground">{s.sub}</p>
              </CardContent>
            </Card>
          </StaggerItem>
        ))}
      </Stagger>

      <Stagger className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Daily volume */}
        <StaggerItem>
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><CalendarRange className="h-4 w-4 text-teal-600" />Daily Punch Volume</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={perDayData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 9 }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="checkins" name="Check-ins" fill="hsl(168 84% 36%)" radius={[3,3,0,0]} />
                  <Bar dataKey="checkouts" name="Check-outs" fill="hsl(217 91% 60%)" radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </StaggerItem>

        {/* Hourly distribution */}
        <StaggerItem>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600" />Punches by Hour
                {peakHour?.punches > 0 && <span className="ml-auto text-xs font-normal text-muted-foreground">peak {peakHour.hour}</span>}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={hourlyData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="hour" tick={{ fontSize: 8 }} interval={1} />
                  <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Line type="monotone" dataKey="punches" stroke="hsl(168 84% 36%)" strokeWidth={2.5} dot={{ r: 2 }} activeDot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </StaggerItem>

        {/* In/out split */}
        <StaggerItem>
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Check-in / Check-out Split</CardTitle></CardHeader>
            <CardContent>
              {pieData.length === 0 ? <p className="text-sm text-muted-foreground">No data for this range.</p> : (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={4} strokeWidth={0}>
                      {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </StaggerItem>

        {/* By device */}
        <StaggerItem>
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">By Device</CardTitle></CardHeader>
            <CardContent>
              {deviceData.every(d => d.total === 0) ? <p className="text-sm text-muted-foreground">No data for this range.</p> : (
                <div className="space-y-3">
                  {deviceData.map(({ name, site, total }) => (
                    <div key={name}>
                      <div className="flex justify-between text-sm mb-1"><span>{name} <span className="text-muted-foreground">({site})</span></span><span className="font-bold">{total}</span></div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <motion.div
                          className="h-full bg-teal-600 rounded-full"
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, (total / (filtered.length || 1)) * 100)}%` }}
                          transition={{ duration: 0.7, ease: 'easeOut' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </StaggerItem>
      </Stagger>

      {/* Employee summary */}
      <Card>
        <CardHeader className="pb-3 flex-row items-center justify-between">
          <CardTitle className="text-base">Employee Summary</CardTitle>
          <Button variant="outline" size="sm" className="gap-2" onClick={() => doExportRaw('xlsx')} disabled={!filtered.length}>
            <FileSpreadsheet className="h-4 w-4" />Raw Logs (Excel)
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {empSummary.length === 0 ? <p className="text-sm text-muted-foreground px-6 pb-6">No punch data for this range.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b bg-muted/50">
                  {['Employee','Check-ins','Check-outs','Days Present','Coverage','Total'].map(h => (
                    <th key={h} className={`px-4 py-2 text-xs font-semibold text-muted-foreground uppercase ${h === 'Employee' ? 'text-left' : 'text-right'}`}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {empSummary.map(e => (
                    <motion.tr
                      key={e.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="border-b last:border-0 hover:bg-muted/30"
                    >
                      <td className="px-4 py-2 font-medium whitespace-nowrap">
                        {e.name}<span className="text-muted-foreground ml-2 text-xs">{e.staffNumber}</span>
                      </td>
                      <td className="px-4 py-2 text-right text-green-600 font-semibold">{e.checkIns}</td>
                      <td className="px-4 py-2 text-right text-blue-600 font-semibold">{e.checkOuts}</td>
                      <td className="px-4 py-2 text-right">{e.daysPresent} / {rangeDays.length}</td>
                      <td className="px-4 py-2 text-right">
                        <span className="inline-flex items-center gap-2">
                          <span className="h-1.5 w-16 bg-muted rounded-full overflow-hidden inline-block">
                            <motion.span
                              className={`block h-full rounded-full ${e.coverage >= 80 ? 'bg-emerald-500' : e.coverage >= 50 ? 'bg-amber-500' : 'bg-red-400'}`}
                              initial={{ width: 0 }} animate={{ width: `${e.coverage}%` }} transition={{ duration: 0.6 }}
                            />
                          </span>
                          <span className="text-xs font-medium tabular-nums">{e.coverage}%</span>
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right font-bold">{e.total}</td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
