import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import BioAppLayout from '@/biometrics/components/BioAppLayout';

import Dashboard     from '@/biometrics/pages/Dashboard';
import Devices       from '@/biometrics/pages/Devices';
import Enrolment     from '@/biometrics/pages/Enrolment';
import PunchLogs     from '@/biometrics/pages/PunchLogs';
import MissingPunches from '@/biometrics/pages/MissingPunches';
import SyncReconcile from '@/biometrics/pages/SyncReconcile';
import Shifts        from '@/biometrics/pages/Shifts';
import Reports       from '@/biometrics/pages/Reports';
import Settings      from '@/biometrics/pages/Settings';

function BioNotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <p className="text-4xl font-bold mb-2">404</p>
      <p className="text-muted-foreground">This biometrics page doesn't exist.</p>
    </div>
  );
}

function BioContent() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!session) return <Navigate to="/auth" replace />;

  return (
    <BioAppLayout>
      <Routes>
        <Route index          element={<Dashboard />} />
        <Route path="devices"    element={<Devices />} />
        <Route path="enrolment"  element={<Enrolment />} />
        <Route path="logs"       element={<PunchLogs />} />
        <Route path="missing"    element={<MissingPunches />} />
        <Route path="sync"       element={<SyncReconcile />} />
        <Route path="shifts"     element={<Shifts />} />
        <Route path="reports"    element={<Reports />} />
        <Route path="settings"   element={<Settings />} />
        <Route path="*"          element={<BioNotFound />} />
      </Routes>
    </BioAppLayout>
  );
}

export default function BioRoot() {
  return <BioContent />;
}
