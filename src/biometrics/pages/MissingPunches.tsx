/**
 * Biometrics â†’ Missing Punches
 * Shows employees with no check-in or check-out for each working day.
 * HR can add manual punch entries for days when the device was offline
 * due to power cuts or other issues.
 */
import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEmployees } from '@/hr/hooks/useSupabaseData';
import { useBiometricDevices } from '@/hr/hooks/useBiometricData';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Plus, CheckCircle2, Loader2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { format, eachDayOfInterval, subDays, isWeekend } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { Shimmer } from '@/biometrics/components/bioMotion';

type PunchLog = {
  employee_id: string;
  punch_time: string;
  punch_type: string;
  synced_to_attendance: boolean;
};

export default function MissingPunches() {
  const qc = useQueryClient();
  const { isAdmin, isGM, isHrManager } = useAuth();
  const canEdit = isAdmin || isGM || isHrManager;

  const today = new Date();
  const [fromDate, setFromDate] = useState(format(subDays(today, 6), 'yyyy-MM-dd'));
  const [toDate,   setToDate]   = useState(format(today, 'yyyy-MM-dd'));

  const { data: employees = [] } = useEmployees();
  const { data: devices = [] }   = useBiometricDevices();

  // Fetch all punch logs in range
  const { data: logs = [], isLoading } = useQuery<PunchLog[]>({
    queryKey: ['bio_logs_range', fromDate, toDate],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('hr_biometric_logs')
        .select('employee_id, punch_time, punch_type, synced_to_attendance')
        .gte('punch_time', fromDate + 'T00:00:00')
        .lte('punch_time', toDate   + 'T23:59:59')
        .order('punch_time');
      if (error) throw error;
      return data as PunchLog[];
    },
  });

  // Days in range (skip weekends for missing punch analysis)
  const days = useMemo(() => {
    return eachDayOfInterval({ start: new Date(fromDate), end: new Date(toDate) })
      .filter(d => !isWeekend(d))
      .map(d => format(d, 'yyyy-MM-dd'));
  }, [fromDate, toDate]);

  // Build set of (employee_id, date, punch_type)
  const punchSet = useMemo(() => {
    const set = new Set<string>();
    logs.forEach(l => {
      const date = l.punch_time.slice(0, 10);
      set.add(`${l.employee_id}|${date}|${l.punch_type}`);
    });
    return set;
  }, [logs]);

  // Find missing check-ins and check-outs
  const missing = useMemo(() => {
    const rows: { emp: typeof employees[0]; date: string; missing: string[] }[] = [];
    employees.forEach(emp => {
      days.forEach(date => {
        const hasIn  = punchSet.has(`${emp.id}|${date}|check_in`);
        const hasOut = punchSet.has(`${emp.id}|${date}|check_out`);
        const miss: string[] = [];
        if (!hasIn)  miss.push('check_in');
        if (!hasOut) miss.push('check_out');
        if (miss.length > 0) rows.push({ emp, date, missing: miss });
      });
    });
    return rows;
  }, [employees, days, punchSet]);

  // Manual punch entry
  const [showManual, setShowManual] = useState(false);
  const [manualForm, setManualForm] = useState({
    employee_id: '', device_id: '', date: format(today, 'yyyy-MM-dd'),
    time: '08:00', punch_type: 'check_in' as 'check_in' | 'check_out',
    notes: 'Manual entry â€” device offline',
  });

  const addManual = useMutation({
    mutationFn: async () => {
      const { employee_id, device_id, date, time, punch_type } = manualForm;
      if (!employee_id) throw new Error('Select an employee');

      const emp = employees.find(e => e.id === employee_id);
      const zkUid = (emp as any)?.zk_uid ?? 0;

      const punchTime = new Date(`${date}T${time}:00+03:00`).toISOString();

      const { error } = await supabase.from('hr_biometric_logs').insert({
        device_id:            device_id || null,
        employee_id,
        zk_uid:               zkUid,
        punch_time:           punchTime,
        punch_type,
        raw_data:             { source: 'manual', notes: manualForm.notes },
        synced_to_attendance: false,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: 'Manual punch added' });
      qc.invalidateQueries({ queryKey: ['bio_logs_range'] });
      qc.invalidateQueries({ queryKey: ['biometric_logs'] });
      setShowManual(false);
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const openManual = (empId?: string, date?: string, type?: string) => {
    setManualForm(f => ({
      ...f,
      employee_id: empId || '',
      date:        date  || format(today, 'yyyy-MM-dd'),
      punch_type:  (type as any) || 'check_in',
    }));
    setShowManual(true);
  };

  return (
    <div>
      <div className="page-header flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="page-title">Missing Punches</h1>
          <p className="page-subtitle">
            Employees with no check-in or check-out â€” usually caused by device being offline (power cut)
          </p>
        </div>
        {canEdit && (
          <Button className="gap-2" onClick={() => openManual()}>
            <Plus className="h-4 w-4" />Add Manual Punch
          </Button>
        )}
      </div>

      {/* Date range filter */}
      <div className="flex gap-3 mb-6 items-end flex-wrap">
        <div>
          <Label className="text-xs text-muted-foreground">From</Label>
          <Input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="w-40 mt-1" />
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">To</Label>
          <Input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="w-40 mt-1" />
        </div>
        <div className="text-sm text-muted-foreground pb-1">
          Checking {days.length} working days Â· {employees.length} employees
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map(i => <Shimmer key={i} className="h-14" />)}
        </div>
      ) : missing.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center gap-3">
          <CheckCircle2 className="h-12 w-12 text-success" />
          <p className="font-semibold text-lg">All punches accounted for</p>
          <p className="text-sm text-muted-foreground">Every employee has check-in and check-out records for all working days in range.</p>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 mb-4 text-sm text-orange-700 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900 rounded-lg px-4 py-2.5">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
            <span><strong>{missing.length}</strong> missing punch record{missing.length !== 1 ? 's' : ''} found. Add manual entries for days when the device was offline due to power cuts.</span>
          </div>

          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  {['Employee','Date','Missing',''].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {missing.map(({ emp, date, missing: miss }, i) => (
                  <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <p className="font-medium">{emp.first_name} {emp.last_name}</p>
                      <p className="text-xs text-muted-foreground">{emp.staff_number}</p>
                    </td>
                    <td className="px-4 py-3">
                      {format(new Date(date), 'EEE dd MMM yyyy')}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5 flex-wrap">
                        {miss.map(m => (
                          <Badge key={m} variant="destructive" className="text-xs capitalize">
                            {m.replace('_', ' ')} missing
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {canEdit && (
                        <div className="flex gap-1">
                          {miss.map(m => (
                            <Button
                              key={m}
                              size="sm"
                              variant="outline"
                              className="text-xs h-7 gap-1"
                              onClick={() => openManual(emp.id, date, m)}
                            >
                              <Plus className="h-3 w-3" />
                              {m === 'check_in' ? 'Add In' : 'Add Out'}
                            </Button>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Manual punch dialog */}
      <Dialog open={showManual} onOpenChange={setShowManual}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-primary" />Manual Punch Entry
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-4">
            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
              Use this for days when the biometric device was offline due to a power cut or fault. The punch will be marked as a manual entry.
            </div>
            <div>
              <Label className="text-xs">Employee <span className="text-destructive">*</span></Label>
              <Select value={manualForm.employee_id} onValueChange={v => setManualForm(f => ({ ...f, employee_id: v }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select employee" /></SelectTrigger>
                <SelectContent>
                  {employees.map(e => <SelectItem key={e.id} value={e.id}>{e.first_name} {e.last_name} â€” {e.staff_number}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Date</Label>
                <Input type="date" value={manualForm.date} onChange={e => setManualForm(f => ({ ...f, date: e.target.value }))} className="mt-1" />
              </div>
              <div>
                <Label className="text-xs">Time (EAT)</Label>
                <Input type="time" value={manualForm.time} onChange={e => setManualForm(f => ({ ...f, time: e.target.value }))} className="mt-1" />
              </div>
            </div>
            <div>
              <Label className="text-xs">Punch Type</Label>
              <Select value={manualForm.punch_type} onValueChange={v => setManualForm(f => ({ ...f, punch_type: v as any }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="check_in">Check In</SelectItem>
                  <SelectItem value="check_out">Check Out</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Device (optional)</Label>
              <Select value={manualForm.device_id} onValueChange={v => setManualForm(f => ({ ...f, device_id: v }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="No device (manual)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">No device</SelectItem>
                  {devices.map(d => <SelectItem key={d.id} value={d.id}>{d.name} â€” {d.site}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Reason / Notes</Label>
              <Input value={manualForm.notes} onChange={e => setManualForm(f => ({ ...f, notes: e.target.value }))} placeholder="e.g. Device offline â€” power cut" className="mt-1" />
            </div>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setShowManual(false)}>Cancel</Button>
            <Button
              onClick={() => addManual.mutate()}
              disabled={addManual.isPending || !manualForm.employee_id}
            >
              {addManual.isPending ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Addingâ€¦</> : 'Add Punch'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
