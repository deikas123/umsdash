/**
 * Biometrics â†’ Shifts
 * View and edit the three shift definitions (DAY / EVE / NGT)
 * and assign default shifts to employees.
 */
import { useState } from 'react';
import { useShiftDefinitions, useUpdateShiftDefinition, useEmployeeShifts, useAssignEmployeeShift, DbShiftDefinition } from '@/hr/hooks/useBiometricData';
import { useEmployees } from '@/hr/hooks/useSupabaseData';
import { Edit2, Clock, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/hooks/use-toast';
import { Shimmer } from '@/biometrics/components/bioMotion';

export default function BioShifts() {
  const { data: shifts = [], isLoading } = useShiftDefinitions();
  const { data: employees = [] } = useEmployees();
  const { data: empShifts = [] } = useEmployeeShifts();
  const updateShift   = useUpdateShiftDefinition();
  const assignShift   = useAssignEmployeeShift();

  const [editShift, setEditShift] = useState<DbShiftDefinition | null>(null);
  const [form, setForm] = useState({ name: '', start_time: '', end_time: '', crosses_midnight: false, grace_minutes: 15 });
  const [saving, setSaving] = useState(false);

  const openEdit = (s: DbShiftDefinition) => {
    setEditShift(s);
    setForm({ name: s.name, start_time: s.start_time.slice(0,5), end_time: s.end_time.slice(0,5), crosses_midnight: s.crosses_midnight, grace_minutes: s.grace_minutes });
  };

  const handleSave = async () => {
    if (!editShift) return;
    setSaving(true);
    try {
      await updateShift.mutateAsync({ id: editShift.id, ...form });
      toast({ title: 'Shift updated' });
      setEditShift(null);
    } catch (e: any) { toast({ title: 'Error', description: e.message, variant: 'destructive' }); }
    finally { setSaving(false); }
  };

  const getEmpShift = (empId: string) => {
    const sorted = empShifts.filter(s => s.employee_id === empId).sort((a, b) => b.effective_from.localeCompare(a.effective_from));
    return sorted[0] ?? null;
  };

  const handleAssign = async (empId: string, shiftId: string) => {
    try {
      await assignShift.mutateAsync({ employee_id: empId, shift_id: shiftId, effective_from: new Date().toISOString().slice(0,10) });
      toast({ title: 'Shift assigned' });
    } catch (e: any) { toast({ title: 'Error', description: e.message, variant: 'destructive' }); }
  };

  const shiftColor = (name: string) => ({ DAY: 'bg-sky-100 text-sky-800', EVE: 'bg-orange-100 text-orange-800', NGT: 'bg-indigo-100 text-indigo-800' }[name] ?? 'bg-muted text-muted-foreground');

  if (isLoading) return (
    <div className="space-y-6">
      <Shimmer className="h-8 w-64" />
      <Shimmer className="h-4 w-96" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[0, 1, 2, 3, 4, 5].map(i => <Shimmer key={i} className="h-36" />)}
      </div>
    </div>
  );

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Shift Definitions</h1>
        <p className="page-subtitle">Manage shift times and assign default shifts to employees</p>
      </div>

      <Tabs defaultValue="definitions">
        <TabsList className="mb-6">
          <TabsTrigger value="definitions" className="gap-2"><Clock className="h-4 w-4" />Shift Definitions</TabsTrigger>
          <TabsTrigger value="assignments" className="gap-2"><Users className="h-4 w-4" />Employee Assignments</TabsTrigger>
        </TabsList>

        <TabsContent value="definitions">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {shifts.map(s => (
              <div key={s.id} className="bg-card rounded-xl border p-5 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <span className={`text-sm px-2.5 py-1 rounded-lg font-bold ${shiftColor(s.name)}`}>{s.name}</span>
                  <button onClick={() => openEdit(s)} className="text-muted-foreground hover:text-primary p-1"><Edit2 className="h-4 w-4" /></button>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Start</span><span className="font-mono font-semibold">{s.start_time.slice(0,5)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">End</span><span className="font-mono font-semibold">{s.end_time.slice(0,5)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Crosses midnight</span><span>{s.crosses_midnight ? 'Yes' : 'No'}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Grace period</span><span>{s.grace_minutes} min</span></div>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="assignments">
          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50"><th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Employee</th><th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Current Default Shift</th><th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Change</th></tr></thead>
              <tbody>
                {employees.map(emp => {
                  const cur = getEmpShift(emp.id);
                  const curShift = cur ? shifts.find(s => s.id === cur.shift_id) : null;
                  return (
                    <tr key={emp.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <p className="font-medium">{emp.first_name} {emp.last_name}</p>
                        <p className="text-xs text-muted-foreground">{emp.staff_number}</p>
                      </td>
                      <td className="px-4 py-3">
                        {curShift ? <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${shiftColor(curShift.name)}`}>{curShift.name}</span> : <span className="text-xs text-muted-foreground">Not assigned</span>}
                      </td>
                      <td className="px-4 py-3">
                        <Select onValueChange={v => handleAssign(emp.id, v)}>
                          <SelectTrigger className="h-8 w-32 text-xs"><SelectValue placeholder="Assignâ€¦" /></SelectTrigger>
                          <SelectContent>
                            {shifts.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Edit shift dialog */}
      <Dialog open={!!editShift} onOpenChange={() => setEditShift(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Edit Shift â€” {editShift?.name}</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-4">
            <div><Label className="text-xs">Shift Name</Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
            <div><Label className="text-xs">Start Time</Label><Input type="time" value={form.start_time} onChange={e => setForm(f => ({ ...f, start_time: e.target.value }))} /></div>
            <div><Label className="text-xs">End Time</Label><Input type="time" value={form.end_time} onChange={e => setForm(f => ({ ...f, end_time: e.target.value }))} /></div>
            <div><Label className="text-xs">Grace Period (minutes)</Label><Input type="number" value={form.grace_minutes} onChange={e => setForm(f => ({ ...f, grace_minutes: Number(e.target.value) }))} /></div>
            <div className="flex items-center justify-between"><Label className="text-xs">Crosses Midnight</Label><Switch checked={form.crosses_midnight} onCheckedChange={v => setForm(f => ({ ...f, crosses_midnight: v }))} /></div>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setEditShift(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Savingâ€¦' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
