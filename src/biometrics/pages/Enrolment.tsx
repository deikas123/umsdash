import { useState } from 'react';
import { useEmployees, useUpdateEmployee } from '@/hr/hooks/useSupabaseData';
import { useBiometricDevices } from '@/hr/hooks/useBiometricData';
import { Search, Fingerprint, CheckCircle2, XCircle, Edit2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { toast } from '@/hooks/use-toast';
import { Shimmer } from '@/biometrics/components/bioMotion';

export default function BioEnrolment() {
  const { data: employees = [], isLoading } = useEmployees();
  const { data: devices = [] } = useBiometricDevices();
  const updateEmployee = useUpdateEmployee();

  const [search, setSearch] = useState('');
  const [filterEnrolled, setFilterEnrolled] = useState<'all' | 'enrolled' | 'not_enrolled'>('all');
  const [editEmp, setEditEmp] = useState<any | null>(null);
  const [zkUidInput, setZkUidInput] = useState('');
  const [saving, setSaving] = useState(false);

  const enrolled    = employees.filter(e => (e as any).zk_uid != null).length;
  const pct         = employees.length > 0 ? Math.round((enrolled / employees.length) * 100) : 0;

  const filtered = employees.filter(e => {
    const q = search.toLowerCase();
    const matchSearch = `${e.first_name} ${e.last_name} ${e.staff_number} ${e.email}`.toLowerCase().includes(q);
    const isEnrolled = (e as any).zk_uid != null;
    const matchFilter = filterEnrolled === 'all' || (filterEnrolled === 'enrolled' && isEnrolled) || (filterEnrolled === 'not_enrolled' && !isEnrolled);
    return matchSearch && matchFilter;
  });

  const openEnrol = (emp: any) => { setEditEmp(emp); setZkUidInput(emp.zk_uid != null ? String(emp.zk_uid) : ''); };

  const handleSave = async () => {
    if (!editEmp) return;
    const uid = zkUidInput.trim() === '' ? null : Number(zkUidInput);
    if (zkUidInput.trim() !== '' && isNaN(uid as number)) { toast({ title: 'ZK UID must be a number', variant: 'destructive' }); return; }
    setSaving(true);
    try {
      await updateEmployee.mutateAsync({ id: editEmp.id, zk_uid: uid } as any);
      toast({ title: uid !== null ? `Enrolled with UID ${uid}` : 'Enrolment removed' });
      setEditEmp(null);
    } catch (e: any) { toast({ title: 'Error', description: e.message, variant: 'destructive' }); }
    finally { setSaving(false); }
  };

  if (isLoading) return (
    <div className="space-y-6">
      <Shimmer className="h-8 w-64" />
      <Shimmer className="h-4 w-96" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[0, 1, 2, 3, 4, 5].map(i => <Shimmer key={i} className="h-20" />)}
      </div>
    </div>
  );

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Employee Enrolment</h1>
        <p className="page-subtitle">Map employees to their ZKTeco UID (fingerprint / face ID number)</p>
      </div>

      {/* Enrolment progress */}
      <div className="bg-card rounded-xl border p-5 shadow-sm mb-6 max-w-md">
        <div className="flex items-center justify-between mb-2">
          <span className="font-semibold">Enrolment Coverage</span>
          <span className="text-2xl font-bold">{pct}%</span>
        </div>
        <Progress value={pct} className="h-2.5" />
        <p className="text-xs text-muted-foreground mt-2">{enrolled} of {employees.length} employees enrolled</p>
      </div>

      <div className="flex gap-3 mb-6 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search employeesâ€¦" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={filterEnrolled} onValueChange={v => setFilterEnrolled(v as any)}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Employees</SelectItem>
            <SelectItem value="enrolled">Enrolled</SelectItem>
            <SelectItem value="not_enrolled">Not Enrolled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b bg-muted/50">
              {['Staff #', 'Name', 'Department', 'ZK UID', 'Status', ''].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(emp => {
              const isEnrolled = (emp as any).zk_uid != null;
              return (
                <tr key={emp.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3 font-mono text-sm">{emp.staff_number}</td>
                  <td className="px-4 py-3">
                    <p className="text-sm font-medium">{emp.first_name} {emp.last_name}</p>
                    <p className="text-xs text-muted-foreground">{emp.email}</p>
                  </td>
                  <td className="px-4 py-3 text-sm">{(emp as any).hr_departments?.name || 'â€”'}</td>
                  <td className="px-4 py-3">
                    {isEnrolled ? (
                      <Badge variant="outline" className="font-mono text-xs gap-1">
                        <Fingerprint className="h-3 w-3" />{(emp as any).zk_uid}
                      </Badge>
                    ) : <span className="text-xs text-muted-foreground">â€”</span>}
                  </td>
                  <td className="px-4 py-3">
                    {isEnrolled
                      ? <span className="flex items-center gap-1 text-xs text-success"><CheckCircle2 className="h-3.5 w-3.5" />Enrolled</span>
                      : <span className="flex items-center gap-1 text-xs text-muted-foreground"><XCircle className="h-3.5 w-3.5" />Not enrolled</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => openEnrol(emp)} className="text-muted-foreground hover:text-primary p-1" title="Enrol / edit UID">
                      <Edit2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filtered.length === 0 && <div className="text-center py-12 text-muted-foreground">No employees match your search.</div>}
      </div>

      {/* Enrolment dialog */}
      <Dialog open={!!editEmp} onOpenChange={() => setEditEmp(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Fingerprint className="h-5 w-5 text-primary" />
              {editEmp?.first_name} {editEmp?.last_name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-4">
            <div>
              <Label className="text-xs">ZK UID <span className="text-muted-foreground">(the numeric ID assigned by the device)</span></Label>
              <Input
                type="number"
                value={zkUidInput}
                onChange={e => setZkUidInput(e.target.value)}
                placeholder="e.g. 42"
                className="mt-1"
              />
              <p className="text-xs text-muted-foreground mt-1">Leave blank to remove enrolment.</p>
            </div>
            {devices.length > 0 && (
              <div className="bg-muted/40 rounded-lg p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground mb-1">How to find the UID</p>
                <p>On the ZKTeco device, go to User Management â†’ check the user list. The number next to the employee's name is their UID.</p>
              </div>
            )}
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setEditEmp(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Savingâ€¦' : 'Save UID'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
