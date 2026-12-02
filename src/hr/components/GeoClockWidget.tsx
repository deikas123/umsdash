/**
 * GeoClockWidget — employee contingency attendance card on /hr/profile.
 * GPS + Live Photo required. ZKTeco K40 is the primary method.
 * This is CONTINGENCY ONLY — only shown when contingency_enabled=true.
 */
import { useState, useCallback } from 'react';
import { MapPin, Loader2, CheckCircle2, XCircle, AlertTriangle, ExternalLink, Camera, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import { CameraCapture } from '@/hr/components/CameraCapture';
import {
  verifyGeoPunch, uploadAttendancePhoto,
  useMyTodayGeoAttendance, useSubmitGeoException,
  useEmployeeBranches,
  type VerifyGeoPunchResult,
} from '@/hr/hooks/useGeoAttendance';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { format } from 'date-fns';

type GpsState = {
  latitude: number; longitude: number;
  accuracy: number; timestamp: number;
} | null;

type Step = 'idle' | 'gps' | 'camera' | 'submitting' | 'result';

function AccuracyBadge({ accuracy, threshold }: { accuracy: number; threshold: number }) {
  const cls = accuracy < 20
    ? 'bg-green-100 text-green-800'
    : accuracy < threshold
    ? 'bg-amber-100 text-amber-800'
    : 'bg-red-100 text-red-800';
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${cls}`}>
      GPS ±{Math.round(accuracy)}m
    </span>
  );
}

interface Props {
  employeeId: string;
  employeeName: string;
  contingencyEnabled: boolean;
}

export function GeoClockWidget({ employeeId, employeeName, contingencyEnabled }: Props) {
  const qc = useQueryClient();
  const { data: todayRecords = [] } = useMyTodayGeoAttendance(employeeId);
  const { data: branches = [] }     = useEmployeeBranches(employeeId);
  const submitException             = useSubmitGeoException();

  const [step, setStep]           = useState<Step>('idle');
  const [gps, setGps]             = useState<GpsState>(null);
  const [gpsError, setGpsError]   = useState('');
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const [result, setResult]       = useState<VerifyGeoPunchResult | null>(null);
  const [showException, setShowException] = useState(false);
  const [exceptionReason, setExceptionReason] = useState('');
  const [submittingException, setSubmittingException] = useState(false);

  const hasClockIn  = todayRecords.some(r => r.punch_type === 'clock_in'  && r.verified);
  const hasClockOut = todayRecords.some(r => r.punch_type === 'clock_out' && r.verified);
  const punchType: 'clock_in' | 'clock_out' = hasClockIn ? 'clock_out' : 'clock_in';
  const isComplete  = hasClockIn && hasClockOut;

  // Smallest accuracy threshold across employee's branches
  const minThreshold = branches.length > 0
    ? Math.min(...branches.map(b => b.hr_geo_branches?.accuracy_threshold_metres ?? 50))
    : 50;

  const acquireGps = useCallback(() => {
    setStep('gps');
    setGpsError('');
    setGps(null);
    if (!navigator.geolocation) {
      setGpsError('GPS is not supported by this browser.');
      setStep('idle');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => {
        setGps({
          latitude:  pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy:  pos.coords.accuracy,
          timestamp: pos.timestamp,
        });
        setStep('camera');
      },
      err => {
        const msg = err.code === 1 ? 'Location permission denied. Please enable GPS in your browser.'
          : err.code === 2 ? 'GPS signal unavailable. Try moving to an open area.'
          : 'GPS timed out. Please try again.';
        setGpsError(msg);
        setStep('idle');
      },
      { timeout: 15000, maximumAge: 60000, enableHighAccuracy: true },
    );
  }, []);

  const handleSubmit = async () => {
    if (!gps || !capturedBlob) return;
    setStep('submitting');
    try {
      // 1. Upload photo first
      const photoPath = await uploadAttendancePhoto(employeeId, capturedBlob, punchType);

      // 2. Call RPC
      const res = await verifyGeoPunch({
        employee_id:    employeeId,
        latitude:       gps.latitude,
        longitude:      gps.longitude,
        accuracy_metres: gps.accuracy,
        punch_type:     punchType,
        client_time:    new Date(gps.timestamp).toISOString(),
        photo_path:     photoPath,
      });

      setResult(res);
      setStep('result');

      if (res.verified) {
        qc.invalidateQueries({ queryKey: ['my_geo_today', employeeId] });
        qc.invalidateQueries({ queryKey: ['attendance'] });
        toast({ title: `${punchType === 'clock_in' ? 'Clocked in' : 'Clocked out'} successfully` });
      }
    } catch (err: any) {
      if (err.message?.includes('No internet') || err.message?.includes('fetch')) {
        toast({
          title: 'No internet connection',
          description: 'Your photo was not submitted. Please try again when connected.',
          variant: 'destructive',
        });
      } else {
        toast({ title: 'Submission failed', description: err.message, variant: 'destructive' });
      }
      setStep('camera');
    }
  };

  const handleReset = () => {
    setStep('idle');
    setGps(null);
    setGpsError('');
    setCapturedBlob(null);
    setCapturedDataUrl(null);
    setResult(null);
  };

  const handleSubmitException = async () => {
    if (!exceptionReason.trim()) return;
    setSubmittingException(true);
    try {
      await submitException.mutateAsync({
        employee_id:    employeeId,
        punch_type:     punchType,
        reason:         exceptionReason,
        latitude:       gps?.latitude,
        longitude:      gps?.longitude,
        accuracy_metres: gps?.accuracy,
      });
      toast({ title: 'Exception request submitted — HR will review it shortly' });
      setShowException(false);
      setExceptionReason('');
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    } finally {
      setSubmittingException(false);
    }
  };

  // ── Not enabled ─────────────────────────────────────────────────────
  if (!contingencyEnabled) {
    return (
      <div className="bg-muted/50 rounded-xl border p-4 text-center text-sm text-muted-foreground">
        <MapPin className="h-6 w-6 mx-auto mb-2 opacity-40" />
        Contingency attendance is not enabled for your account.<br />
        Please use the fingerprint device at your branch.
      </div>
    );
  }

  // ── Complete ─────────────────────────────────────────────────────────
  if (isComplete) {
    return (
      <div className="bg-green-50 dark:bg-green-950/30 rounded-xl border border-green-200 p-4 text-center">
        <CheckCircle2 className="h-8 w-8 text-success mx-auto mb-2" />
        <p className="font-semibold text-sm">Attendance complete for today</p>
        <p className="text-xs text-muted-foreground mt-1">
          In: {todayRecords.find(r=>r.punch_type==='clock_in'  && r.verified) ? format(new Date(todayRecords.find(r=>r.punch_type==='clock_in' && r.verified)!.server_time), 'HH:mm') : '—'} &nbsp;·&nbsp;
          Out: {todayRecords.find(r=>r.punch_type==='clock_out' && r.verified) ? format(new Date(todayRecords.find(r=>r.punch_type==='clock_out' && r.verified)!.server_time), 'HH:mm') : '—'}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border shadow-sm overflow-hidden">
      {/* Contingency banner */}
      <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2.5 flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0" />
        <p className="text-xs text-amber-800 dark:text-amber-300 font-medium">
          Contingency attendance — ZKTeco fingerprint is the primary method. This record will be reviewed by HR.
        </p>
      </div>

      <div className="p-4 space-y-4">
        {/* Employee info */}
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-sm">
            {employeeName.split(' ').map(n=>n[0]).join('').slice(0,2)}
          </div>
          <div>
            <p className="font-semibold text-sm">{employeeName}</p>
            <p className="text-xs text-muted-foreground">
              {punchType === 'clock_in' ? 'Not yet clocked in today' : 'Clocked in — ready to clock out'}
            </p>
          </div>
        </div>

        {/* Step: idle */}
        {step === 'idle' && (
          <div className="space-y-3">
            {gpsError && (
              <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 rounded-lg p-3">
                <XCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <div>
                  <p>{gpsError}</p>
                  <button onClick={() => setShowException(true)} className="text-xs underline mt-1">Request Exception</button>
                </div>
              </div>
            )}
            <Button onClick={acquireGps} className="w-full gap-2" size="lg">
              <MapPin className="h-4 w-4" />
              Start — {punchType === 'clock_in' ? 'Clock In' : 'Clock Out'}
            </Button>
            <p className="text-xs text-muted-foreground text-center">GPS location and a live photo are required.</p>
          </div>
        )}

        {/* Step: acquiring GPS */}
        {step === 'gps' && (
          <div className="flex flex-col items-center gap-3 py-4">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium">Acquiring GPS location…</p>
            <p className="text-xs text-muted-foreground">Please stay still and ensure location is enabled.</p>
          </div>
        )}

        {/* Step: camera + GPS ready */}
        {step === 'camera' && gps && (
          <div className="space-y-4">
            {/* GPS status */}
            <div className="flex items-center justify-between bg-muted/40 rounded-lg px-3 py-2">
              <div className="flex items-center gap-2 text-sm">
                <MapPin className="h-4 w-4 text-primary" />
                <span>Location acquired</span>
              </div>
              <div className="flex items-center gap-2">
                <AccuracyBadge accuracy={gps.accuracy} threshold={minThreshold} />
                {gps.accuracy > minThreshold && (
                  <span className="text-xs text-destructive">Poor signal</span>
                )}
              </div>
            </div>
            {gps.accuracy > minThreshold && (
              <div className="text-xs text-amber-700 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 rounded-lg px-3 py-2">
                GPS accuracy (±{Math.round(gps.accuracy)}m) exceeds the {minThreshold}m threshold. Your submission may be rejected.
                <button onClick={acquireGps} className="ml-2 underline flex items-center gap-1 inline-flex"><RefreshCw className="h-3 w-3" />Retry GPS</button>
              </div>
            )}

            {/* Camera */}
            <div>
              <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                <Camera className="h-3.5 w-3.5" /> Take a selfie to confirm your identity
              </p>
              <CameraCapture
                onCapture={(blob, dataUrl) => { setCapturedBlob(blob); setCapturedDataUrl(dataUrl); }}
                onClear={() => { setCapturedBlob(null); setCapturedDataUrl(null); }}
                capturedDataUrl={capturedDataUrl}
              />
            </div>

            {/* Submit button */}
            <Button
              onClick={handleSubmit}
              disabled={!capturedBlob || !gps}
              className="w-full gap-2"
              size="lg"
            >
              {punchType === 'clock_in' ? 'Clock In' : 'Clock Out'}
            </Button>

            {!capturedBlob && <p className="text-xs text-muted-foreground text-center">Capture a photo to enable submission.</p>}

            <button onClick={() => setShowException(true)} className="w-full text-xs text-muted-foreground underline">
              Can't take a photo or outside the zone? Request Exception
            </button>
          </div>
        )}

        {/* Step: submitting */}
        {step === 'submitting' && (
          <div className="flex flex-col items-center gap-3 py-6">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium">Uploading photo and verifying location…</p>
            <p className="text-xs text-muted-foreground">Please do not close this page.</p>
          </div>
        )}

        {/* Step: result */}
        {step === 'result' && result && (
          <AnimatePresence>
            <motion.div initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} className="space-y-3">
              {result.verified ? (
                <div className="flex flex-col items-center gap-3 py-4 text-center">
                  <CheckCircle2 className="h-12 w-12 text-success" />
                  <div>
                    <p className="font-bold text-base">{punchType === 'clock_in' ? 'Clocked In' : 'Clocked Out'}</p>
                    <p className="text-sm text-muted-foreground">Branch: {result.branch_name}</p>
                    <p className="text-xs text-muted-foreground">Distance from zone centre: {Math.round(result.distance_metres ?? 0)}m</p>
                    {result.suspicious && (
                      <p className="text-xs text-amber-600 mt-1 flex items-center justify-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Flagged for HR review
                      </p>
                    )}
                  </div>
                  {result.server_time && (
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(result.server_time), 'dd MMM yyyy HH:mm:ss')}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 py-4 text-center">
                  <XCircle className="h-12 w-12 text-destructive" />
                  <div>
                    <p className="font-bold text-base">Location not verified</p>
                    <p className="text-sm text-muted-foreground capitalize">{(result.reason ?? '').replace(/_/g,' ')}</p>
                    {result.nearest_branch_name && (
                      <p className="text-xs text-muted-foreground">
                        Nearest branch: {result.nearest_branch_name} — {Math.round(result.distance_metres ?? 0)}m away (zone: {result.radius_metres}m radius)
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2 w-full">
                    <Button variant="outline" onClick={handleReset} className="flex-1">Try Again</Button>
                    <Button variant="outline" onClick={() => setShowException(true)} className="flex-1 gap-1">
                      <ExternalLink className="h-3.5 w-3.5" />Request Exception
                    </Button>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      {/* Exception request dialog */}
      <Dialog open={showException} onOpenChange={setShowException}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Request Attendance Exception</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-4">
            <p className="text-sm text-muted-foreground">
              Explain why you cannot use the standard fingerprint or geo-attendance method. HR will review and manually record your attendance if approved.
            </p>
            <div>
              <Label className="text-xs">Reason <span className="text-destructive">*</span></Label>
              <Textarea
                value={exceptionReason}
                onChange={e => setExceptionReason(e.target.value)}
                placeholder="e.g. Biometric device offline, GPS unavailable in basement…"
                rows={3}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setShowException(false)}>Cancel</Button>
            <Button onClick={handleSubmitException} disabled={submittingException || !exceptionReason.trim()}>
              {submittingException ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Submitting…</> : 'Submit Exception'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
