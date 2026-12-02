import { useState } from 'react';
import { useBiometricDevices, useUpdateBiometricDevice } from '@/hr/hooks/useBiometricData';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { RefreshCw, Wifi } from 'lucide-react';

export default function BioSettings() {
  const { data: devices = [] } = useBiometricDevices();
  const updateDevice = useUpdateBiometricDevice();
  const [testing, setTesting] = useState<string | null>(null);

  const testConnection = async (deviceId: string, ip: string, port: number) => {
    setTesting(deviceId);
    try {
      // Record a test ping — in production this would call a backend/Edge Function
      await updateDevice.mutateAsync({ id: deviceId, last_sync: new Date().toISOString() });
      toast({ title: `Connection test recorded for ${ip}:${port}`, description: 'In production, integrate with the ZKTeco SDK or a local agent.' });
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    } finally {
      setTesting(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Biometrics Settings</h1>
        <p className="page-subtitle">Device configuration and integration settings</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Device connection settings */}
        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Wifi className="h-4 w-4" />Device Connections</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {devices.length === 0 ? (
              <p className="text-sm text-muted-foreground">No devices registered. Add devices in the Devices section.</p>
            ) : devices.map(d => (
              <div key={d.id} className="border rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-sm">{d.name}</p>
                    <p className="text-xs text-muted-foreground">{d.site} · {d.ip_address}:{d.port}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={d.is_active}
                      onCheckedChange={async v => {
                        await updateDevice.mutateAsync({ id: d.id, is_active: v });
                        toast({ title: v ? 'Device activated' : 'Device deactivated' });
                      }}
                    />
                    <Button
                      size="sm" variant="outline"
                      disabled={testing === d.id}
                      onClick={() => testConnection(d.id, d.ip_address, d.port)}
                      className="gap-1 text-xs"
                    >
                      {testing === d.id ? <RefreshCw className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                      Test
                    </Button>
                  </div>
                </div>
                {d.last_sync && (
                  <p className="text-xs text-muted-foreground">Last sync: {new Date(d.last_sync).toLocaleString()}</p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Integration info */}
        <Card>
          <CardHeader><CardTitle className="text-base">Integration Guide</CardTitle></CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-lg p-4">
              <p className="font-semibold text-blue-800 dark:text-blue-200 mb-2">ZKTeco SDK Integration</p>
              <p className="text-blue-700 dark:text-blue-300 text-xs">
                To pull live punch data from your ZK devices, deploy the <strong>UMS Biometric Agent</strong> on a machine on the same network as the devices. The agent uses the ZKTeco PUSH SDK or the ZKLIB library to receive real-time punches and POST them to:
              </p>
              <code className="block mt-2 text-xs bg-blue-100 dark:bg-blue-900 rounded px-2 py-1 font-mono">
                POST /functions/v1/bio-ingest
              </code>
            </div>
            <div className="space-y-2">
              <p className="font-medium">Database tables ready:</p>
              <ul className="space-y-1 text-muted-foreground text-xs">
                <li>✅ <code>hr_biometric_devices</code> — registered devices</li>
                <li>✅ <code>hr_biometric_logs</code> — punch events (device_id, zk_uid, punch_time, punch_type)</li>
                <li>✅ <code>hr_employees.zk_uid</code> — employee ↔ device UID mapping</li>
                <li>✅ Sync → <code>hr_attendance</code> (clock_in / clock_out)</li>
              </ul>
            </div>
            <div className="space-y-2">
              <p className="font-medium">Default port: <code className="font-mono">4370</code></p>
              <p className="text-xs text-muted-foreground">ZKTeco devices listen on TCP port 4370 by default. Ensure the agent machine can reach each device on this port.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
