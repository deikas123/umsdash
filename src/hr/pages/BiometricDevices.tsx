import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useBiometricDevices, useCreateBiometricDevice, useUpdateBiometricDevice, useDeleteBiometricDevice, DbBiometricDevice } from '@/hr/hooks/useBiometricData';
import { Fingerprint, Plus, Edit2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/hooks/use-toast';

type DeviceForm = {
  name: string;
  site: string;
  ip_address: string;
  port: number;
  zk_serial: string;
  is_active: boolean;
};

const emptyForm: DeviceForm = {
  name: '',
  site: 'Capital One',
  ip_address: '',
  port: 4370,
  zk_serial: '',
  is_active: true,
};

function formatLastSync(ts: string | null): string {
  if (!ts) return '—';
  const d = new Date(ts);
  return d.toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function BiometricDevices() {
  const { role } = useAuth();
  const canManage = role === 'hr_manager' || role === 'gm';

  const { data: devices = [], isLoading } = useBiometricDevices();
  const createDevice = useCreateBiometricDevice();
  const updateDevice = useUpdateBiometricDevice();
  const deleteDevice = useDeleteBiometricDevice();

  const [showDialog, setShowDialog] = useState(false);
  const [editingDevice, setEditingDevice] = useState<DbBiometricDevice | null>(null);
  const [form, setForm] = useState<DeviceForm>(emptyForm);

  const openAdd = () => {
    setForm(emptyForm);
    setEditingDevice(null);
    setShowDialog(true);
  };

  const openEdit = (device: DbBiometricDevice) => {
    setForm({
      name: device.name,
      site: device.site,
      ip_address: device.ip_address,
      port: device.port,
      zk_serial: device.zk_serial || '',
      is_active: device.is_active,
    });
    setEditingDevice(device);
    setShowDialog(true);
  };

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.ip_address.trim()) {
      toast({ title: 'Name and IP address are required', variant: 'destructive' });
      return;
    }
    try {
      const payload = {
        name: form.name.trim(),
        site: form.site,
        ip_address: form.ip_address.trim(),
        port: form.port,
        zk_serial: form.zk_serial.trim() || null,
        is_active: form.is_active,
      };
      if (editingDevice) {
        await updateDevice.mutateAsync({ id: editingDevice.id, ...payload });
        toast({ title: 'Device updated' });
      } else {
        await createDevice.mutateAsync(payload);
        toast({ title: 'Device added' });
      }
      setShowDialog(false);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handleDelete = async (device: DbBiometricDevice) => {
    if (!confirm(`Delete device "${device.name}"? This cannot be undone.`)) return;
    try {
      await deleteDevice.mutateAsync(device.id);
      toast({ title: 'Device deleted' });
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="page-header flex items-center justify-between">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Fingerprint className="h-7 w-7 text-primary" /> Biometric Devices
          </h1>
          <p className="page-subtitle">Manage ZKTeco K40 devices at each site</p>
        </div>
        {canManage && (
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4 mr-1" /> Add Device
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {devices.length} device{devices.length !== 1 ? 's' : ''} registered
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="text-center py-10 text-muted-foreground">Loading...</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Site</TableHead>
                  <TableHead>IP : Port</TableHead>
                  <TableHead>Serial</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead>Last Sync</TableHead>
                  {canManage && <TableHead>Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {devices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={canManage ? 7 : 6} className="text-center text-muted-foreground py-8">
                      No devices registered yet
                    </TableCell>
                  </TableRow>
                ) : devices.map(device => (
                  <TableRow key={device.id}>
                    <TableCell className="font-medium">{device.name}</TableCell>
                    <TableCell>{device.site}</TableCell>
                    <TableCell className="font-mono text-sm">{device.ip_address}:{device.port}</TableCell>
                    <TableCell className="text-muted-foreground">{device.zk_serial || '—'}</TableCell>
                    <TableCell>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${device.is_active ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'}`}>
                        {device.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">{formatLastSync(device.last_sync)}</TableCell>
                    {canManage && (
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(device)}>
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDelete(device)} className="text-destructive hover:text-destructive">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingDevice ? 'Edit Device' : 'Add Device'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div>
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Main Entrance K40"
              />
            </div>
            <div>
              <Label>Site</Label>
              <Select value={form.site} onValueChange={v => setForm(p => ({ ...p, site: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Capital One">Capital One</SelectItem>
                  <SelectItem value="Crown Z">Crown Z</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <Label>IP Address</Label>
                <Input
                  value={form.ip_address}
                  onChange={e => setForm(p => ({ ...p, ip_address: e.target.value }))}
                  placeholder="192.168.1.201"
                />
              </div>
              <div>
                <Label>Port</Label>
                <Input
                  type="number"
                  value={form.port}
                  onChange={e => setForm(p => ({ ...p, port: Number(e.target.value) }))}
                />
              </div>
            </div>
            <div>
              <Label>ZK Serial (optional)</Label>
              <Input
                value={form.zk_serial}
                onChange={e => setForm(p => ({ ...p, zk_serial: e.target.value }))}
                placeholder="e.g. ABCD1234"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={e => setForm(p => ({ ...p, is_active: e.target.checked }))}
                className="rounded border-input"
              />
              <span className="text-sm">Active (enabled for sync)</span>
            </label>
            <Button
              onClick={handleSubmit}
              className="w-full"
              disabled={createDevice.isPending || updateDevice.isPending}
            >
              {editingDevice ? 'Update Device' : 'Add Device'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
