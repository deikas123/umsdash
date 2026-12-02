/**
 * Biometrics â†’ Sync & Reconcile
 * Shows unsynced punch logs and allows HR to convert them to hr_attendance records.
 */
import { useState } from 'react';
import { useBiometricLogs, useBiometricDevices } from '@/hr/hooks/useBiometricData';
import { useEmployees } from '@/hr/hooks/useSupabaseData';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { RefreshCw, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { useQueryClient } from '@tanstack/react-query';
import { Shimmer } from '@/biometrics/components/bioMotion';

export default function SyncReconcile() {
  const qc = useQueryClient();
  const { data: logs = [], isLoading } = useBiometricLogs();
  const { data: devices = [] } = useBiometricDevices();
  const { data: employees = [] } = useEmployees();

  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState(0);

  const unsynced = logs.filter(l => !l.synced_to_attendance);
  const synced   = logs.filter(l =>  l.synced_to_attendance);

  const devName = (id: string) => devices.find(d => d.id === id)?.name ?? 'â€”';
  const empName = (id: string | null) => {
    if (!id) return null;
    const e = employees.find(x => x.id === id);
    return e ? `${e.first_name} ${e.last_name}` : null;
  };

  const handleSync = async () => {
    if (unsynced.length === 0) return;
    setSyncing(true);
    setProgress(0);

    let done = 0;
    let succeeded = 0;
    let failed = 0;

    for (const log of unsynced) {
      try {
        if (log.employee_id) {
          const punchDate = format(new Date(log.punch_time), 'yyyy-MM-dd');
          const punchTime = format(new Date(log.punch_time), 'HH:mm:ss');

          if (log.punch_type === 'check_in') {
            // Upsert attendance record with clock_in
            await supabase.from('hr_attendance').upsert({
              employee_id: log.employee_id,
              date: punchDate,
              clock_in: punchTime,
              status: 'present',
            }, { onConflict: 'employee_id,date' });
          } else if (log.punch_type === 'check_out') {
            // Update existing record with clock_out
            await supabase.from('hr_attendance')
              .update({ clock_out: punchTime })
              .eq('employee_id', log.employee_id)
              .eq('date', punchDate);
          }
        }

        // Mark log as synced
        await supabase.from('hr_biometric_logs')
          .update({ synced_to_attendance: true })
          .eq('id', log.id);

        succeeded++;
      } catch {
        failed++;
      }

      done++;
      setProgress(Math.round((done / unsynced.length) * 100));
    }

    setSyncing(false);
    qc.invalidateQueries({ queryKey: ['biometric_logs'] });
    qc.invalidateQueries({ queryKey: ['attendance'] });

    if (failed === 0) {
      toast({ title: `Sync complete â€” ${succeeded} records synced to attendance` });
    } else {
      toast({ title: `Sync finished`, description: `${succeeded} synced, ${failed} failed`, variant: 'destructive' });
    }
  };

  if (isLoading) return (
    <div className="space-y-6">
      <Shimmer className="h-8 w-72" />
      <Shimmer className="h-4 w-96" />
      <Shimmer className="h-24" />
      <Shimmer className="h-64" />
    </div>
  );

  return (
    <div>
      <div className="page-header flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="page-title">Sync & Reconcile</h1>
          <p className="page-subtitle">Convert biometric punch logs into HR attendance records</p>
        </div>
        <Button
          onClick={handleSync}
          disabled={syncing || unsynced.length === 0}
          className="gap-2"
        >
          {syncing ? <><Loader2 className="h-4 w-4 animate-spin" />Syncingâ€¦</> : <><RefreshCw className="h-4 w-4" />Sync {unsynced.length} Records</>}
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Total Logs',     value: logs.length,       color: 'text-foreground' },
          { label: 'Synced',         value: synced.length,     color: 'text-success' },
          { label: 'Pending Sync',   value: unsynced.length,   color: unsynced.length > 0 ? 'text-orange-500' : 'text-success' },
        ].map(s => (
          <div key={s.label} className="bg-card rounded-xl border p-5 shadow-sm text-center">
            <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-sm text-muted-foreground mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {syncing && (
        <div className="bg-card rounded-xl border p-5 shadow-sm mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Syncing to attendance recordsâ€¦</span>
            <span className="text-sm font-bold">{progress}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>
      )}

      {/* Unsynced list */}
      {unsynced.length > 0 && (
        <div className="mb-6">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-orange-500" /> Pending ({unsynced.length})
          </h2>
          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50">{['Employee','Device','Punch Time','Type'].map(h=><th key={h} className="text-left px-4 py-2 text-xs font-semibold text-muted-foreground uppercase">{h}</th>)}</tr></thead>
              <tbody>
                {unsynced.slice(0, 50).map(log => (
                  <tr key={log.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2 font-medium">{empName(log.employee_id) ?? <span className="text-muted-foreground italic">UID {log.zk_uid}</span>}</td>
                    <td className="px-4 py-2 text-muted-foreground">{devName(log.device_id)}</td>
                    <td className="px-4 py-2">{format(new Date(log.punch_time), 'dd MMM yyyy HH:mm:ss')}</td>
                    <td className="px-4 py-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${log.punch_type === 'check_in' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'}`}>
                        {log.punch_type.replace('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {unsynced.length > 50 && <p className="text-xs text-muted-foreground px-4 py-2">Showing 50 of {unsynced.length}</p>}
          </div>
        </div>
      )}

      {/* Recently synced */}
      {synced.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-success" /> Recently Synced
          </h2>
          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50">{['Employee','Device','Punch Time','Type'].map(h=><th key={h} className="text-left px-4 py-2 text-xs font-semibold text-muted-foreground uppercase">{h}</th>)}</tr></thead>
              <tbody>
                {synced.slice(0, 20).map(log => (
                  <tr key={log.id} className="border-b last:border-0 hover:bg-muted/30 opacity-70">
                    <td className="px-4 py-2 font-medium">{empName(log.employee_id) ?? `UID ${log.zk_uid}`}</td>
                    <td className="px-4 py-2 text-muted-foreground">{devName(log.device_id)}</td>
                    <td className="px-4 py-2">{format(new Date(log.punch_time), 'dd MMM yyyy HH:mm:ss')}</td>
                    <td className="px-4 py-2">
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-muted text-muted-foreground">{log.punch_type.replace('_', ' ')}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
