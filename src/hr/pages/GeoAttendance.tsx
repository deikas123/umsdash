/**
 * HR Geo-Attendance Management — /hr/geo-attendance
 * Branches · Employee Assignments · Live Monitor · Review · Audit Log
 */
import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/hooks/use-toast';
import { Plus, Edit2, MapPin, Users, Eye, CheckCircle2, XCircle, AlertTriangle, Loader2, Camera } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { useEmployees } from '@/hr/hooks/useSupabaseData';
import {
  useGeoBranches, useCreateGeoBranch, useUpdateGeoBranch,
  useAllEmployeeBranches, useAssignEmployeeBranch, useRemoveEmployeeBranch,
  useGeoAttendance, useGeoExceptions, useReviewGeoException,
  useGeoAuditLog, useUpdatePhotoReview,
  getPhotoSignedUrl,
  type GeoBranch, type GeoAttendance,
} from '@/hr/hooks/useGeoAttendance';

// ── Method badge ───────────────────────────────────────────────────────
function MethodBadge({ method }: { method: string }) {
  const cfg: Record<string, { label: string; cls: string }> = {
    biometric: { label: 'Biometric', cls: 'bg-indigo-100 text-indigo-800' },
    geo:       { label: 'Geo-Lock',  cls: 'bg-teal-100 text-teal-800' },
    manual:    { label: 'Manual',    cls: 'bg-muted text-muted-foreground' },
  };
  const c = cfg[method] ?? cfg.manual;
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c.cls}`}>{c.label}</span>;
}

function VerifiedBadge({ verified, notes }: { verified: boolean; notes?: string | null }) {
  const suspicious = notes?.startsWith('suspicious');
  if (verified && suspicious) return <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-amber-100 text-amber-800">⚠ Suspicious</span>;
  if (verified) return <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-green-100 text-green-800">✓ Verified</span>;
  return <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-red-100 text-red-800">✗ Unverified</span>;
}

// ── Photo thumbnail ────────────────────────────────────────────────────
function PhotoThumb({ path, onView }: { path: string | null; onView: (url: string) => void }) {
  const [loading, setLoading] = useState(false);
  if (!path) return <span className="text-xs text-amber-600 bg-amber-50 px-2 py-0.5 rounded">No photo</span>;
  return (
    <button
      onClick={async () => {
        setLoading(true);
        try { const url = await getPhotoSignedUrl(path); onView(url); }
        catch { toast({ title: 'Could not load photo', variant: 'destructive' }); }
        finally { setLoading(false); }
      }}
      className="flex items-center gap-1 text-xs text-primary underline"
      disabled={loading}
    >
      {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Camera className="h-3 w-3" />}
      View Photo
    </button>
  );
}

export default function GeoAttendancePage() {
  const { user, isAdmin, isGM, isHrManager } = useAuth();
  const canEdit = isAdmin || isGM || isHrManager;
  const { data: employees = [] } = useEmployees();
  const { data: branches = [] }  = useGeoBranches();
  const createBranch = useCreateGeoBranch();
  const updateBranch = useUpdateGeoBranch();
  const { data: allEmpBranches = [] } = useAllEmployeeBranches();
  const assignBranch  = useAssignEmployeeBranch();
  const removeBranch  = useRemoveEmployeeBranch();
  const { data: todayRecords = [] } = useGeoAttendance({ date: new Date().toISOString().slice(0,10) });
  const { data: exceptions = [] }   = useGeoExceptions();
  const reviewException = useReviewGeoException();
  const { data: auditLog = [] }     = useGeoAuditLog();
  const updatePhotoReview = useUpdatePhotoReview();

  // Branch form
  const [showBranchForm, setShowBranchForm] = useState(false);
  const [editBranch, setEditBranch] = useState<GeoBranch | null>(null);
  const [bForm, setBForm] = useState({ name:'', address:'', latitude:'', longitude:'', radius_metres:100, accuracy_threshold_metres:50, is_active:true });
  const [savingBranch, setSavingBranch] = useState(false);

  const openCreateBranch = () => { setEditBranch(null); setBForm({ name:'',address:'',latitude:'',longitude:'',radius_metres:100,accuracy_threshold_metres:50,is_active:true }); setShowBranchForm(true); };
  const openEditBranch = (b: GeoBranch) => { setEditBranch(b); setBForm({ name:b.name,address:b.address,latitude:String(b.latitude),longitude:String(b.longitude),radius_metres:b.radius_metres,accuracy_threshold_metres:b.accuracy_threshold_metres,is_active:b.is_active }); setShowBranchForm(true); };

  const handleSaveBranch = async () => {
    if (!bForm.name || !bForm.latitude || !bForm.longitude) { toast({ title:'Name, latitude and longitude required', variant:'destructive' }); return; }
    setSavingBranch(true);
    try {
      const payload = { ...bForm, latitude: parseFloat(bForm.latitude), longitude: parseFloat(bForm.longitude) };
      if (editBranch) await updateBranch.mutateAsync({ id: editBranch.id, ...payload });
      else await createBranch.mutateAsync(payload as any);
      toast({ title: editBranch ? 'Branch updated' : 'Branch created' });
      setShowBranchForm(false);
    } catch (e:any) { toast({ title:'Error', description:e.message, variant:'destructive' }); }
    finally { setSavingBranch(false); }
  };

  // Assign branch form
  const [assignEmpId, setAssignEmpId] = useState('');
  const [assignBranchId, setAssignBranchId] = useState('');
  const [assignPrimary, setAssignPrimary] = useState(false);

  const handleAssign = async () => {
    if (!assignEmpId || !assignBranchId) { toast({ title:'Select employee and branch', variant:'destructive' }); return; }
    try { await assignBranch.mutateAsync({ employee_id:assignEmpId, branch_id:assignBranchId, is_primary:assignPrimary }); toast({ title:'Branch assigned' }); }
    catch (e:any) { toast({ title:'Error', description:e.message, variant:'destructive' }); }
  };

  // Exception review
  const [reviewId, setReviewId] = useState('');
  const [reviewStatus, setReviewStatus] = useState<'approved'|'rejected'>('approved');
  const [reviewNotes, setReviewNotes] = useState('');
  const [showReviewDialog, setShowReviewDialog] = useState(false);

  const handleReview = async () => {
    if (!reviewId || !reviewNotes.trim()) { toast({ title:'Notes required', variant:'destructive' }); return; }
    try {
      await reviewException.mutateAsync({ id:reviewId, status:reviewStatus, review_notes:reviewNotes, reviewed_by: user?.id ?? '' });
      toast({ title:`Exception ${reviewStatus}` });
      setShowReviewDialog(false);
      setReviewNotes('');
    } catch (e:any) { toast({ title:'Error', description:e.message, variant:'destructive' }); }
  };

  // Photo viewer
  const [photoUrl, setPhotoUrl] = useState<string|null>(null);

  const empName = (id:string) => { const e = employees.find(x=>x.id===id); return e ? `${e.first_name} ${e.last_name}` : '—'; };
  const branchName = (id:string|null) => id ? (branches.find(b=>b.id===id)?.name ?? '—') : '—';

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Geo-Locked Attendance</h1>
        <p className="page-subtitle">Configure geofences, review contingency submissions and manage exceptions</p>
      </div>

      <Tabs defaultValue="branches">
        <TabsList className="mb-6 flex-wrap">
          <TabsTrigger value="branches"><MapPin className="h-4 w-4 mr-1.5" />Branches</TabsTrigger>
          <TabsTrigger value="assignments"><Users className="h-4 w-4 mr-1.5" />Assignments</TabsTrigger>
          <TabsTrigger value="monitor">Live Monitor</TabsTrigger>
          <TabsTrigger value="review">
            Review
            {todayRecords.filter(r=>r.photo_review_status==='pending' && r.verified).length > 0 && (
              <Badge variant="destructive" className="ml-1.5 text-[10px] px-1 py-0">{todayRecords.filter(r=>r.photo_review_status==='pending' && r.verified).length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="exceptions">
            Exceptions
            {exceptions.filter(e=>e.status==='pending').length > 0 && (
              <Badge variant="destructive" className="ml-1.5 text-[10px] px-1 py-0">{exceptions.filter(e=>e.status==='pending').length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        {/* ── BRANCHES ── */}
        <TabsContent value="branches">
          <div className="flex justify-between items-center mb-4">
            <p className="text-sm text-muted-foreground">{branches.length} branches configured</p>
            {canEdit && <Button className="gap-2" onClick={openCreateBranch}><Plus className="h-4 w-4"/>Add Branch</Button>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {branches.map(b => (
              <div key={b.id} className="bg-card rounded-xl border p-5 shadow-sm">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-2"><h3 className="font-semibold">{b.name}</h3><Badge variant={b.is_active?'default':'secondary'} className="text-xs">{b.is_active?'Active':'Inactive'}</Badge></div>
                    <p className="text-xs text-muted-foreground mt-0.5">{b.address}</p>
                  </div>
                  {canEdit && <button onClick={()=>openEditBranch(b)} className="text-muted-foreground hover:text-primary p-1"><Edit2 className="h-4 w-4"/></button>}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div><span className="text-muted-foreground">Lat/Lng</span><p className="font-mono">{b.latitude}, {b.longitude}</p></div>
                  <div><span className="text-muted-foreground">Geofence radius</span><p>{b.radius_metres}m</p></div>
                  <div><span className="text-muted-foreground">GPS accuracy threshold</span><p>±{b.accuracy_threshold_metres}m</p></div>
                  <div><span className="text-muted-foreground">Assigned employees</span><p>{allEmpBranches.filter(eb=>eb.branch_id===b.id).length}</p></div>
                </div>
              </div>
            ))}
            {branches.length === 0 && <p className="text-muted-foreground col-span-2 py-8 text-center">No branches configured yet.</p>}
          </div>
        </TabsContent>

        {/* ── ASSIGNMENTS ── */}
        <TabsContent value="assignments">
          {canEdit && (
            <div className="bg-card rounded-xl border p-4 shadow-sm mb-4">
              <p className="text-sm font-semibold mb-3">Assign Employee to Branch</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <Label className="text-xs">Employee</Label>
                  <Select value={assignEmpId} onValueChange={setAssignEmpId}>
                    <SelectTrigger className="mt-1 h-9"><SelectValue placeholder="Select employee"/></SelectTrigger>
                    <SelectContent>{employees.map(e=><SelectItem key={e.id} value={e.id}>{e.first_name} {e.last_name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Branch</Label>
                  <Select value={assignBranchId} onValueChange={setAssignBranchId}>
                    <SelectTrigger className="mt-1 h-9"><SelectValue placeholder="Select branch"/></SelectTrigger>
                    <SelectContent>{branches.filter(b=>b.is_active).map(b=><SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex items-center gap-2 pb-1">
                    <Switch checked={assignPrimary} onCheckedChange={setAssignPrimary} id="primary"/>
                    <Label htmlFor="primary" className="text-xs cursor-pointer">Primary</Label>
                  </div>
                </div>
                <div className="flex items-end">
                  <Button onClick={handleAssign} disabled={!assignEmpId||!assignBranchId} className="w-full h-9">Assign</Button>
                </div>
              </div>
            </div>
          )}
          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50">{['Employee','Branch','Primary','Assigned',''].map(h=><th key={h} className="text-left px-4 py-2 text-xs font-semibold text-muted-foreground uppercase">{h}</th>)}</tr></thead>
              <tbody>
                {allEmpBranches.map(eb=>(
                  <tr key={eb.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2 font-medium">{empName(eb.employee_id)}</td>
                    <td className="px-4 py-2">{(eb as any).hr_geo_branches?.name ?? branchName(eb.branch_id)}</td>
                    <td className="px-4 py-2">{eb.is_primary ? <Badge variant="default" className="text-xs">Primary</Badge> : '—'}</td>
                    <td className="px-4 py-2 text-muted-foreground text-xs">{format(new Date(eb.created_at),'dd MMM yyyy')}</td>
                    <td className="px-4 py-2">{canEdit&&<button onClick={()=>removeBranch.mutate(eb.id)} className="text-xs text-destructive hover:underline">Remove</button>}</td>
                  </tr>
                ))}
                {allEmpBranches.length===0&&<tr><td colSpan={5} className="text-center py-8 text-muted-foreground">No assignments yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* ── LIVE MONITOR ── */}
        <TabsContent value="monitor">
          <div className="grid grid-cols-3 gap-4 mb-6">
            {[
              ['Total Today', todayRecords.length, ''],
              ['Verified', todayRecords.filter(r=>r.verified).length, 'text-success'],
              ['Flagged', todayRecords.filter(r=>r.notes?.startsWith('suspicious')).length, 'text-orange-500'],
            ].map(([l,v,c])=>(
              <div key={l as string} className="bg-card rounded-xl border p-4 shadow-sm text-center">
                <p className={`text-2xl font-bold ${c}`}>{v}</p>
                <p className="text-xs text-muted-foreground">{l}</p>
              </div>
            ))}
          </div>
          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50">{['Employee','Type','Branch','Distance','Accuracy','Time','Status'].map(h=><th key={h} className="text-left px-4 py-2 text-xs font-semibold text-muted-foreground uppercase">{h}</th>)}</tr></thead>
              <tbody>
                {todayRecords.map(r=>(
                  <tr key={r.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2 font-medium">{(r as any).hr_employees ? `${(r as any).hr_employees.first_name} ${(r as any).hr_employees.last_name}` : empName(r.employee_id)}</td>
                    <td className="px-4 py-2 capitalize">{r.punch_type.replace('_',' ')}</td>
                    <td className="px-4 py-2">{(r as any).hr_geo_branches?.name ?? branchName(r.branch_id)}</td>
                    <td className="px-4 py-2">{r.distance_from_branch != null ? `${Math.round(r.distance_from_branch)}m` : '—'}</td>
                    <td className="px-4 py-2">±{Math.round(r.accuracy_metres)}m</td>
                    <td className="px-4 py-2 whitespace-nowrap">{format(new Date(r.server_time),'HH:mm:ss')}</td>
                    <td className="px-4 py-2"><VerifiedBadge verified={r.verified} notes={r.notes}/></td>
                  </tr>
                ))}
                {todayRecords.length===0&&<tr><td colSpan={7} className="text-center py-8 text-muted-foreground">No geo-attendance records today.</td></tr>}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* ── REVIEW (photos) ── */}
        <TabsContent value="review">
          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50">{['Employee','Type','Time','Verified','Photo','Photo Status','Action'].map(h=><th key={h} className="text-left px-4 py-2 text-xs font-semibold text-muted-foreground uppercase">{h}</th>)}</tr></thead>
              <tbody>
                {todayRecords.map(r=>(
                  <tr key={r.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2 font-medium">{(r as any).hr_employees ? `${(r as any).hr_employees.first_name} ${(r as any).hr_employees.last_name}` : empName(r.employee_id)}</td>
                    <td className="px-4 py-2 capitalize">{r.punch_type.replace('_',' ')}</td>
                    <td className="px-4 py-2 whitespace-nowrap">{format(new Date(r.server_time),'HH:mm dd MMM')}</td>
                    <td className="px-4 py-2"><VerifiedBadge verified={r.verified} notes={r.notes}/></td>
                    <td className="px-4 py-2"><PhotoThumb path={r.photo_path} onView={setPhotoUrl}/></td>
                    <td className="px-4 py-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${r.photo_review_status==='verified'?'bg-green-100 text-green-800':r.photo_review_status==='suspicious'?'bg-red-100 text-red-800':'bg-muted text-muted-foreground'}`}>
                        {r.photo_review_status}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      {canEdit && r.photo_review_status==='pending' && r.photo_path && (
                        <div className="flex gap-1">
                          <button onClick={()=>updatePhotoReview.mutate({id:r.id,photo_review_status:'verified'})} className="text-xs text-success hover:underline">Verify</button>
                          <span className="text-muted-foreground">·</span>
                          <button onClick={()=>updatePhotoReview.mutate({id:r.id,photo_review_status:'suspicious'})} className="text-xs text-destructive hover:underline">Flag</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {todayRecords.length===0&&<tr><td colSpan={7} className="text-center py-8 text-muted-foreground">No records to review.</td></tr>}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* ── EXCEPTIONS ── */}
        <TabsContent value="exceptions">
          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50">{['Employee','Type','Reason','Submitted','Status','Action'].map(h=><th key={h} className="text-left px-4 py-2 text-xs font-semibold text-muted-foreground uppercase">{h}</th>)}</tr></thead>
              <tbody>
                {exceptions.map(ex=>(
                  <tr key={ex.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2 font-medium">{(ex as any).hr_employees ? `${(ex as any).hr_employees.first_name} ${(ex as any).hr_employees.last_name}` : empName(ex.employee_id)}</td>
                    <td className="px-4 py-2 capitalize">{ex.punch_type.replace('_',' ')}</td>
                    <td className="px-4 py-2 max-w-[180px] truncate" title={ex.reason}>{ex.reason}</td>
                    <td className="px-4 py-2 whitespace-nowrap text-muted-foreground">{formatDistanceToNow(new Date(ex.created_at),{addSuffix:true})}</td>
                    <td className="px-4 py-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ex.status==='approved'?'bg-green-100 text-green-800':ex.status==='rejected'?'bg-red-100 text-red-800':'bg-amber-100 text-amber-800'}`}>
                        {ex.status}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      {canEdit && ex.status==='pending' && (
                        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={()=>{ setReviewId(ex.id); setReviewStatus('approved'); setReviewNotes(''); setShowReviewDialog(true); }}>
                          <Eye className="h-3 w-3 mr-1"/>Review
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {exceptions.length===0&&<tr><td colSpan={6} className="text-center py-8 text-muted-foreground">No exception requests.</td></tr>}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* ── AUDIT LOG ── */}
        <TabsContent value="audit">
          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50">{['Action','Employee','Details','Time'].map(h=><th key={h} className="text-left px-4 py-2 text-xs font-semibold text-muted-foreground uppercase">{h}</th>)}</tr></thead>
              <tbody>
                {auditLog.map(a=>(
                  <tr key={a.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2"><span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded">{a.action}</span></td>
                    <td className="px-4 py-2">{(a as any).hr_employees ? `${(a as any).hr_employees.first_name} ${(a as any).hr_employees.last_name}` : a.employee_id ? empName(a.employee_id) : '—'}</td>
                    <td className="px-4 py-2 text-xs text-muted-foreground max-w-[200px] truncate">{JSON.stringify(a.details)}</td>
                    <td className="px-4 py-2 text-xs text-muted-foreground whitespace-nowrap">{formatDistanceToNow(new Date(a.created_at),{addSuffix:true})}</td>
                  </tr>
                ))}
                {auditLog.length===0&&<tr><td colSpan={4} className="text-center py-8 text-muted-foreground">No audit events yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Branch form dialog */}
      <Dialog open={showBranchForm} onOpenChange={setShowBranchForm}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{editBranch?'Edit Branch':'Add Branch'}</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-4">
            {[['name','Branch Name','text'],['address','Address','text'],['latitude','Latitude','text'],['longitude','Longitude','text']] .map(([k,l,t]) => (
              <div key={k}><Label className="text-xs">{l}</Label><Input type={t} value={(bForm as any)[k]} onChange={e=>setBForm(f=>({...f,[k]:e.target.value}))} className="mt-1"/></div>
            ))}
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-xs">Radius (metres)</Label><Input type="number" value={bForm.radius_metres} onChange={e=>setBForm(f=>({...f,radius_metres:Number(e.target.value)}))} className="mt-1"/></div>
              <div><Label className="text-xs">GPS Threshold (metres)</Label><Input type="number" value={bForm.accuracy_threshold_metres} onChange={e=>setBForm(f=>({...f,accuracy_threshold_metres:Number(e.target.value)}))} className="mt-1"/></div>
            </div>
            <div className="flex items-center justify-between"><Label className="text-xs">Active</Label><Switch checked={bForm.is_active} onCheckedChange={v=>setBForm(f=>({...f,is_active:v}))}/></div>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={()=>setShowBranchForm(false)}>Cancel</Button>
            <Button onClick={handleSaveBranch} disabled={savingBranch}>{savingBranch?'Saving…':'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Exception review dialog */}
      <Dialog open={showReviewDialog} onOpenChange={setShowReviewDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Review Exception Request</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-4">
            <div className="flex gap-2">
              <Button variant={reviewStatus==='approved'?'default':'outline'} className="flex-1 gap-1" onClick={()=>setReviewStatus('approved')}><CheckCircle2 className="h-4 w-4"/>Approve</Button>
              <Button variant={reviewStatus==='rejected'?'destructive':'outline'} className="flex-1 gap-1" onClick={()=>setReviewStatus('rejected')}><XCircle className="h-4 w-4"/>Reject</Button>
            </div>
            <div><Label className="text-xs">Notes <span className="text-destructive">*</span></Label><Textarea value={reviewNotes} onChange={e=>setReviewNotes(e.target.value)} placeholder="Reason for decision…" rows={2} className="mt-1"/></div>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={()=>setShowReviewDialog(false)}>Cancel</Button>
            <Button onClick={handleReview} disabled={!reviewNotes.trim()}>Submit Review</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Full-size photo viewer */}
      <Dialog open={!!photoUrl} onOpenChange={()=>setPhotoUrl(null)}>
        <DialogContent className="max-w-sm p-2">
          {photoUrl && <img src={photoUrl} alt="Attendance photo" className="w-full rounded-lg" />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
