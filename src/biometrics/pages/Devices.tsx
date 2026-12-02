import { useState } from 'react';
import { motion } from 'framer-motion';
import { useBiometricDevices, useCreateBiometricDevice, useUpdateBiometricDevice, useDeleteBiometricDevice } from '@/hr/hooks/useBiometricData';
import { Plus, Edit2, Trash2, RefreshCw, Wifi } from 'lucide-react';
import { LiveDot, Stagger, StaggerItem, Shimmer } from '@/biometrics/components/bioMotion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';

type DeviceForm = { name: string; site: string; ip_address: string; port: number; zk_serial: string; is_active: boolean };
const blank: DeviceForm = { name: '', site: '', ip_address: '', port: 4370, zk_serial: '', is_active: true };

export default function BioDevices() {
  const { data: devices = [], isLoading } = useBiometricDevices();
  const create = useCreateBiometricDevice();
  const update = useUpdateBiometricDevice();
  const del    = useDeleteBiometricDevice();

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<DeviceForm>(blank);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const openCreate = () => { setEditId(null); setForm(blank); setShowForm(true); };
  const openEdit = (d: any) => { setEditId(d.id); setForm({ name: d.name, site: d.site, ip_address: d.ip_address, port: d.port, zk_serial: d.zk_serial || '', is_active: d.is_active }); setShowForm(true); };

  const handleSave = async () => {
    if (!form.name || !form.ip_address || !form.site) { toast({ title: 'Name, site and IP are required', variant: 'destructive' }); return; }
    setSaving(true);
    try {
      if (editId) { await update.mutateAsync({ id: editId, ...form, zk_serial: form.zk_serial || null }); toast({ title: 'Device updated' }); }
      else { await create.mutateAsync({ ...form, zk_serial: form.zk_serial || null }); toast({ title: 'Device registered' }); }
      setShowForm(false);
    } catch (e: any) { toast({ title: 'Error', description: e.message, variant: 'destructive' }); }
    finally { setSaving(false); }
  };

  if (isLoading) return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {[0, 1, 2, 3, 4, 5].map(i => <Shimmer key={i} className="h-44" />)}
    </div>
  );

  return (
    <div>
      <div className="page-header flex items-center justify-between">
        <div>
          <h1 className="page-title">Biometric Devices</h1>
          <p className="page-subtitle">Register and manage ZKTeco fingerprint/face devices · {devices.length} devices</p>
        </div>
        <Button className="gap-2" onClick={openCreate}><Plus className="h-4 w-4" />Register Device</Button>
      </div>

      <Stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {devices.map(d => (
          <StaggerItem key={d.id}>
            <motion.div
              whileHover={{ y: -5, boxShadow: '0 12px 30px -8px hsl(168 84% 36% / 0.25)' }}
              whileTap={{ scale: 0.99 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
              className="relative bg-card rounded-xl border p-5 shadow-sm overflow-hidden group"
            >
              <div
                className={`absolute inset-x-0 top-0 h-1 transition-opacity ${d.is_active ? 'opacity-100' : 'opacity-30'}`}
                style={{ background: d.is_active ? 'linear-gradient(90deg, hsl(168 84% 36%), hsl(152 66% 45%))' : 'hsl(var(--muted))' }}
              />
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <LiveDot online={d.is_active} className="mr-0.5" />
                    <h3 className="font-semibold">{d.name}</h3>
                    <Badge variant={d.is_active ? 'default' : 'secondary'} className="text-xs">
                      {d.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{d.site}</p>
                </div>
                <div className="flex gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                  <motion.button whileHover={{ scale: 1.2, color: 'hsl(var(--primary))' }} whileTap={{ scale: 0.85 }} onClick={() => openEdit(d)} className="text-muted-foreground hover:text-primary p-1"><Edit2 className="h-4 w-4" /></motion.button>
                  <motion.button whileHover={{ scale: 1.2, color: 'hsl(var(--destructive))' }} whileTap={{ scale: 0.85 }} onClick={() => setDeleteTarget({ id: d.id, name: d.name })} className="text-muted-foreground hover:text-destructive p-1"><Trash2 className="h-4 w-4" /></motion.button>
                </div>
              </div>

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">IP Address</span><span className="font-mono">{d.ip_address}:{d.port}</span></div>
                {d.zk_serial && <div className="flex justify-between"><span className="text-muted-foreground">Serial</span><span className="font-mono text-xs">{d.zk_serial}</span></div>}
                <div className="flex justify-between"><span className="text-muted-foreground">Last Sync</span>
                  <span className="flex items-center gap-1">
                    <motion.span
                      animate={d.is_active ? { rotate: 360 } : {}}
                      transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
                      className="inline-flex"
                    >
                      <RefreshCw className="h-3 w-3 text-muted-foreground" />
                    </motion.span>
                    {d.last_sync ? formatDistanceToNow(new Date(d.last_sync), { addSuffix: true }) : 'Never'}
                  </span>
                </div>
              </div>
            </motion.div>
          </StaggerItem>
        ))}
        {devices.length === 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className="col-span-3 text-center py-16 text-muted-foreground"
          >
            <Wifi className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p>No devices registered yet.</p>
          </motion.div>
        )}
      </Stagger>

      {/* Form dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{editId ? 'Edit Device' : 'Register Device'}</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-4">
            <div><Label className="text-xs">Device Name <span className="text-destructive">*</span></Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Main Entrance" /></div>
            <div><Label className="text-xs">Site / Location <span className="text-destructive">*</span></Label><Input value={form.site} onChange={e => setForm(f => ({ ...f, site: e.target.value }))} placeholder="e.g. Nairobi HQ" /></div>
            <div><Label className="text-xs">IP Address <span className="text-destructive">*</span></Label><Input value={form.ip_address} onChange={e => setForm(f => ({ ...f, ip_address: e.target.value }))} placeholder="192.168.1.100" /></div>
            <div><Label className="text-xs">Port</Label><Input type="number" value={form.port} onChange={e => setForm(f => ({ ...f, port: Number(e.target.value) }))} /></div>
            <div><Label className="text-xs">ZK Serial Number (optional)</Label><Input value={form.zk_serial} onChange={e => setForm(f => ({ ...f, zk_serial: e.target.value }))} placeholder="CZCE..." /></div>
            <div className="flex items-center justify-between">
              <Label className="text-xs">Active</Label>
              <Switch checked={form.is_active} onCheckedChange={v => setForm(f => ({ ...f, is_active: v }))} />
            </div>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Remove Device</AlertDialogTitle><AlertDialogDescription>Remove {deleteTarget?.name}? All logs from this device will also be deleted.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={async () => { if (!deleteTarget) return; await del.mutateAsync(deleteTarget.id); setDeleteTarget(null); toast({ title: 'Device removed' }); }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
