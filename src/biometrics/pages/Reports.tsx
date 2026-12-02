import { useState } from 'react';
import { useBiometricLogs, useBiometricDevices } from '@/hr/hooks/useBiometricData';
import { useEmployees } from '@/hr/hooks/useSupabaseData';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Download } from 'lucide-react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval } from 'date-fns';

export default function BioReports() {
  const { data: logs = [] } = useBiometricLogs();
  const { data: employees = [] } = useEmployees();
  const { data: devices = [] } = useBiometricDevices();

  const [viewMonth, setViewMonth] = useState(() => format(new Date(), 'yyyy-MM'));

  const monthLogs = logs.filter(l => l.punch_time.startsWith(viewMonth));

  // Punches per day chart
  const monthStart = new Date(viewMonth + '-01');
  const days = eachDayOfInterval({ start: startOfMonth(monthStart), end: endOfMonth(monthStart) });
  const perDayData = days.map(d => {
    const dateStr = format(d, 'yyyy-MM-dd');
    return {
      date: format(d, 'd'),
      punches: monthLogs.filter(l => l.punch_time.startsWith(dateStr)).length,
    };
  });

  // Per-employee summary
  const empSummary = employees.map(emp => {
    const empLogs = monthLogs.filter(l => l.employee_id === emp.id);
    const checkIns  = empLogs.filter(l => l.punch_type === 'check_in').length;
    const checkOuts = empLogs.filter(l => l.punch_type === 'check_out').length;
    return { emp, checkIns, checkOuts, total: empLogs.length };
  }).filter(e => e.total > 0).sort((a, b) => b.total - a.total);

  // Per-device summary
  const devSummary = devices.map(dev => ({
    dev,
    total: monthLogs.filter(l => l.device_id === dev.id).length,
  })).filter(d => d.total > 0);

  // Months for selector
  const months: string[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    months.push(format(d, 'yyyy-MM'));
  }

  const exportCsv = () => {
    const rows = empSummary.map(e => [
      `${e.emp.first_name} ${e.emp.last_name}`, e.emp.staff_number, e.checkIns, e.checkOuts, e.total,
    ]);
    const csv = [['Employee','Staff#','Check-ins','Check-outs','Total'], ...rows].map(r => r.join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url;
    a.download = `biometric-report-${viewMonth}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="page-header flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="page-title">Biometric Reports</h1>
          <p className="page-subtitle">Punch activity summary and attendance analytics</p>
        </div>
        <div className="flex gap-2">
          <Select value={viewMonth} onValueChange={setViewMonth}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              {months.map(m => <SelectItem key={m} value={m}>{format(new Date(m + '-01'), 'MMMM yyyy')}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" className="gap-2" onClick={exportCsv} disabled={empSummary.length === 0}>
            <Download className="h-4 w-4" />Export CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          ['Total Punches', monthLogs.length, ''],
          ['Check-ins', monthLogs.filter(l=>l.punch_type==='check_in').length, 'text-green-600'],
          ['Check-outs', monthLogs.filter(l=>l.punch_type==='check_out').length, 'text-blue-600'],
        ].map(([l,v,c]) => (
          <Card key={l as string}><CardContent className="p-5"><p className={`text-3xl font-bold ${c}`}>{v}</p><p className="text-sm text-muted-foreground">{l}</p></CardContent></Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Daily Punch Volume — {format(new Date(viewMonth+'-01'),'MMMM yyyy')}</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={perDayData} margin={{ bottom: 0 }}>
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="punches" fill="hsl(var(--primary))" radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">By Device</CardTitle></CardHeader>
          <CardContent>
            {devSummary.length === 0 ? <p className="text-sm text-muted-foreground">No data for this month.</p> : (
              <div className="space-y-3">
                {devSummary.map(({ dev, total }) => (
                  <div key={dev.id}>
                    <div className="flex justify-between text-sm mb-1"><span>{dev.name} <span className="text-muted-foreground">({dev.site})</span></span><span className="font-bold">{total}</span></div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, (total / (monthLogs.length || 1)) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Employee Summary</CardTitle></CardHeader>
        <CardContent className="p-0">
          {empSummary.length === 0 ? <p className="text-sm text-muted-foreground px-6 pb-6">No punch data for this month.</p> : (
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50"><th className="text-left px-4 py-2 text-xs font-semibold text-muted-foreground uppercase">Employee</th><th className="text-right px-4 py-2 text-xs font-semibold text-muted-foreground uppercase">Check-ins</th><th className="text-right px-4 py-2 text-xs font-semibold text-muted-foreground uppercase">Check-outs</th><th className="text-right px-4 py-2 text-xs font-semibold text-muted-foreground uppercase">Total</th></tr></thead>
              <tbody>
                {empSummary.map(({ emp, checkIns, checkOuts, total }) => (
                  <tr key={emp.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2 font-medium">{emp.first_name} {emp.last_name}<span className="text-muted-foreground ml-2 text-xs">{emp.staff_number}</span></td>
                    <td className="px-4 py-2 text-right text-green-600 font-semibold">{checkIns}</td>
                    <td className="px-4 py-2 text-right text-blue-600 font-semibold">{checkOuts}</td>
                    <td className="px-4 py-2 text-right font-bold">{total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
