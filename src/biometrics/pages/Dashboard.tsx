import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Fingerprint, Wifi, WifiOff, Clock, Users, RefreshCw, AlertTriangle } from 'lucide-react';
import {
  useBiometricDevices, useBiometricLogs, useShiftDefinitions,
} from '@/hr/hooks/useBiometricData';
import { useEmployees } from '@/hr/hooks/useSupabaseData';
import { formatDistanceToNow } from 'date-fns';

export default function BioDashboard() {
  const navigate = useNavigate();
  const { data: devices = [] } = useBiometricDevices();
  const { data: logs = [] } = useBiometricLogs();
  const { data: shifts = [] } = useShiftDefinitions();
  const { data: employees = [] } = useEmployees();

  const activeDevices  = devices.filter(d => d.is_active).length;
  const offlineDevices = devices.filter(d => !d.is_active).length;
  const unsynced       = logs.filter(l => !l.synced_to_attendance).length;
  const todayLogs      = logs.filter(l => new Date(l.punch_time).toDateString() === new Date().toDateString()).length;
  const enrolledEmps   = employees.filter(e => (e as any).zk_uid != null).length;

  const recentLogs = logs.slice(0, 8);

  const stats = [
    { label: 'Active Devices',    value: activeDevices,  sub: `${offlineDevices} inactive`, icon: Wifi,       color: 'text-teal-500',   path: '/biometrics/devices' },
    { label: 'Punches Today',     value: todayLogs,      sub: 'check-ins & outs',            icon: Clock,      color: 'text-blue-500',   path: '/biometrics/logs' },
    { label: 'Unsynced Logs',     value: unsynced,       sub: 'pending reconciliation',      icon: RefreshCw,  color: unsynced > 0 ? 'text-orange-500' : 'text-green-500', path: '/biometrics/sync' },
    { label: 'Enrolled Employees',value: enrolledEmps,   sub: `of ${employees.length} total`,icon: Users,      color: 'text-purple-500', path: '/biometrics/enrolment' },
  ];

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Biometrics Dashboard</h1>
        <p className="page-subtitle">ZKTeco device management, punch logs, and attendance reconciliation</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {stats.map(s => (
          <Card key={s.label} className="cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all" onClick={() => navigate(s.path)}>
            <CardContent className="p-5 flex items-start gap-3">
              <div className={`mt-0.5 ${s.color}`}><s.icon className="h-5 w-5" /></div>
              <div>
                <p className="text-2xl font-bold">{s.value}</p>
                <p className="text-xs font-medium text-foreground">{s.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{s.sub}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Device status */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Fingerprint className="h-4 w-4" />Registered Devices</CardTitle></CardHeader>
          <CardContent className="p-0">
            {devices.length === 0 ? (
              <p className="text-sm text-muted-foreground px-6 pb-6">No devices registered yet. <button onClick={() => navigate('/biometrics/devices')} className="text-primary underline">Add one</button>.</p>
            ) : (
              <table className="w-full">
                <tbody>
                  {devices.map(d => (
                    <tr key={d.id} className="border-t first:border-t-0 hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium">{d.name}</p>
                        <p className="text-xs text-muted-foreground">{d.site} · {d.ip_address}:{d.port}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={d.is_active ? 'default' : 'secondary'} className="text-xs">
                          {d.is_active ? <><Wifi className="h-3 w-3 mr-1" />Online</> : <><WifiOff className="h-3 w-3 mr-1" />Offline</>}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {d.last_sync ? `Synced ${formatDistanceToNow(new Date(d.last_sync), { addSuffix: true })}` : 'Never synced'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        {/* Recent punches */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Clock className="h-4 w-4" />Recent Punches</CardTitle></CardHeader>
          <CardContent className="p-0">
            {recentLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground px-6 pb-6">No punch logs yet.</p>
            ) : (
              <table className="w-full">
                <tbody>
                  {recentLogs.map(log => {
                    const emp = employees.find(e => e.id === log.employee_id);
                    return (
                      <tr key={log.id} className="border-t first:border-t-0 hover:bg-muted/30">
                        <td className="px-4 py-3">
                          <p className="text-sm font-medium">{emp ? `${emp.first_name} ${emp.last_name}` : `UID ${log.zk_uid}`}</p>
                          <p className="text-xs text-muted-foreground">{new Date(log.punch_time).toLocaleString()}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${log.punch_type === 'check_in' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'}`}>
                            {log.punch_type.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {!log.synced_to_attendance && (
                            <span title="Not yet synced to attendance"><AlertTriangle className="h-3.5 w-3.5 text-orange-500" /></span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
