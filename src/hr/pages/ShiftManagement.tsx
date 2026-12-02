import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useEmployees } from '@/hr/hooks/useSupabaseData';
import {
  useShiftDefinitions,
  useUpdateShiftDefinition,
  useEmployeeShifts,
  useAssignEmployeeShift,
  DbShiftDefinition,
} from '@/hr/hooks/useBiometricData';
import { CalendarClock, Edit2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/hooks/use-toast';

type ShiftForm = {
  name: string;
  start_time: string;
  end_time: string;
  crosses_midnight: boolean;
  grace_minutes: number;
};

const emptyShiftForm: ShiftForm = {
  name: '',
  start_time: '08:00',
  end_time: '17:00',
  crosses_midnight: false,
  grace_minutes: 15,
};

export default function ShiftManagement() {
  const { role } = useAuth();
  const canManage = role === 'hr_manager' || role === 'gm';

  const { data: shifts = [] } = useShiftDefinitions();
  const { data: employees = [] } = useEmployees();
  const { data: employeeShifts = [] } = useEmployeeShifts();
  const updateShift = useUpdateShiftDefinition();
  const assignShift = useAssignEmployeeShift();

  const [editingShift, setEditingShift] = useState<DbShiftDefinition | null>(null);
  const [shiftForm, setShiftForm] = useState<ShiftForm>(emptyShiftForm);

  // Per-employee pending assignment state: { shiftId, effectiveFrom }
  const [pendingAssignments, setPendingAssignments] = useState<
    Record<string, { shiftId: string; effectiveFrom: string }>
  >({});

  const openEditShift = (shift: DbShiftDefinition) => {
    setShiftForm({
      name: shift.name,
      start_time: shift.start_time,
      end_time: shift.end_time,
      crosses_midnight: shift.crosses_midnight,
      grace_minutes: shift.grace_minutes,
    });
    setEditingShift(shift);
  };

  const handleUpdateShift = async () => {
    if (!editingShift) return;
    if (!shiftForm.name.trim()) {
      toast({ title: 'Shift name is required', variant: 'destructive' });
      return;
    }
    try {
      await updateShift.mutateAsync({ id: editingShift.id, ...shiftForm });
      toast({ title: 'Shift updated' });
      setEditingShift(null);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  // Find the most recent shift assignment for an employee
  const getCurrentShiftId = (employeeId: string): string => {
    const assignments = employeeShifts
      .filter(es => es.employee_id === employeeId)
      .sort((a, b) => b.effective_from.localeCompare(a.effective_from));
    return assignments[0]?.shift_id || '';
  };

  const handleSaveAssignment = async (employeeId: string) => {
    const pending = pendingAssignments[employeeId];
    if (!pending?.shiftId) {
      toast({ title: 'Select a shift first', variant: 'destructive' });
      return;
    }
    try {
      await assignShift.mutateAsync({
        employee_id: employeeId,
        shift_id: pending.shiftId,
        effective_from: pending.effectiveFrom || new Date().toISOString().split('T')[0],
      });
      toast({ title: 'Shift assigned' });
      setPendingAssignments(prev => {
        const next = { ...prev };
        delete next[employeeId];
        return next;
      });
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const activeEmployees = employees.filter(e => e.status === 'active');

  return (
    <div className="space-y-6">
      <div className="page-header">
        <h1 className="page-title flex items-center gap-2">
          <CalendarClock className="h-7 w-7 text-primary" /> Shift Management
        </h1>
        <p className="page-subtitle">Define shifts and assign employees to their schedules</p>
      </div>

      <Tabs defaultValue="definitions">
        <TabsList>
          <TabsTrigger value="definitions">Shift Definitions</TabsTrigger>
          <TabsTrigger value="assignments">Employee Shifts</TabsTrigger>
        </TabsList>

        <TabsContent value="definitions" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Start</TableHead>
                    <TableHead>End</TableHead>
                    <TableHead>Crosses Midnight</TableHead>
                    <TableHead>Grace (min)</TableHead>
                    {canManage && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shifts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={canManage ? 6 : 5} className="text-center text-muted-foreground py-8">
                        No shift definitions found
                      </TableCell>
                    </TableRow>
                  ) : shifts.map(shift => (
                    <TableRow key={shift.id}>
                      <TableCell className="font-medium">{shift.name}</TableCell>
                      <TableCell>{shift.start_time}</TableCell>
                      <TableCell>{shift.end_time}</TableCell>
                      <TableCell>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${shift.crosses_midnight ? 'bg-info/10 text-info' : 'bg-muted text-muted-foreground'}`}>
                          {shift.crosses_midnight ? 'Yes' : 'No'}
                        </span>
                      </TableCell>
                      <TableCell>{shift.grace_minutes}</TableCell>
                      {canManage && (
                        <TableCell>
                          <Button variant="ghost" size="sm" onClick={() => openEditShift(shift)}>
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="assignments" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Staff #</TableHead>
                    <TableHead>Assigned Shift</TableHead>
                    <TableHead>Effective From</TableHead>
                    {canManage && <TableHead>Save</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeEmployees.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={canManage ? 5 : 4} className="text-center text-muted-foreground py-8">
                        No active employees
                      </TableCell>
                    </TableRow>
                  ) : activeEmployees.map(emp => {
                    const currentShiftId = getCurrentShiftId(emp.id);
                    const pending = pendingAssignments[emp.id];
                    const displayShiftId = pending?.shiftId ?? currentShiftId;

                    return (
                      <TableRow key={emp.id}>
                        <TableCell className="font-medium">{emp.first_name} {emp.last_name}</TableCell>
                        <TableCell className="text-muted-foreground">{emp.staff_number}</TableCell>
                        <TableCell>
                          {canManage ? (
                            <Select
                              value={displayShiftId}
                              onValueChange={v => setPendingAssignments(prev => ({
                                ...prev,
                                [emp.id]: {
                                  shiftId: v,
                                  effectiveFrom: prev[emp.id]?.effectiveFrom || new Date().toISOString().split('T')[0],
                                },
                              }))}
                            >
                              <SelectTrigger className="w-44">
                                <SelectValue placeholder="Select shift" />
                              </SelectTrigger>
                              <SelectContent>
                                {shifts.map(s => (
                                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <span>{shifts.find(s => s.id === currentShiftId)?.name || '—'}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {canManage ? (
                            <Input
                              type="date"
                              className="w-36"
                              value={pending?.effectiveFrom || new Date().toISOString().split('T')[0]}
                              onChange={e => setPendingAssignments(prev => ({
                                ...prev,
                                [emp.id]: {
                                  shiftId: prev[emp.id]?.shiftId || currentShiftId,
                                  effectiveFrom: e.target.value,
                                },
                              }))}
                            />
                          ) : (
                            <span className="text-muted-foreground text-sm">
                              {employeeShifts
                                .filter(es => es.employee_id === emp.id)
                                .sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0]
                                ?.effective_from || '—'}
                            </span>
                          )}
                        </TableCell>
                        {canManage && (
                          <TableCell>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!pending?.shiftId || assignShift.isPending}
                              onClick={() => handleSaveAssignment(emp.id)}
                            >
                              Save
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Edit Shift Dialog */}
      <Dialog open={!!editingShift} onOpenChange={() => setEditingShift(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Shift</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div>
              <Label>Shift Name</Label>
              <Input
                value={shiftForm.name}
                onChange={e => setShiftForm(p => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Day Shift"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Start Time</Label>
                <Input
                  type="time"
                  value={shiftForm.start_time}
                  onChange={e => setShiftForm(p => ({ ...p, start_time: e.target.value }))}
                />
              </div>
              <div>
                <Label>End Time</Label>
                <Input
                  type="time"
                  value={shiftForm.end_time}
                  onChange={e => setShiftForm(p => ({ ...p, end_time: e.target.value }))}
                />
              </div>
            </div>
            <div>
              <Label>Grace Period (minutes)</Label>
              <Input
                type="number"
                value={shiftForm.grace_minutes}
                onChange={e => setShiftForm(p => ({ ...p, grace_minutes: Number(e.target.value) }))}
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={shiftForm.crosses_midnight}
                onChange={e => setShiftForm(p => ({ ...p, crosses_midnight: e.target.checked }))}
                className="rounded border-input"
              />
              <span className="text-sm">Crosses midnight (night shift)</span>
            </label>
            <Button
              onClick={handleUpdateShift}
              className="w-full"
              disabled={updateShift.isPending}
            >
              Update Shift
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
