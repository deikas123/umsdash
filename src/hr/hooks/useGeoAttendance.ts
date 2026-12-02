import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

// ── Types ─────────────────────────────────────────────────────────────
export type GeoBranch = {
  id: string; name: string; address: string;
  latitude: number; longitude: number;
  radius_metres: number; accuracy_threshold_metres: number;
  is_active: boolean; created_at: string; updated_at: string;
};

export type EmployeeBranch = {
  id: string; employee_id: string; branch_id: string;
  is_primary: boolean; created_at: string;
  hr_geo_branches?: GeoBranch;
};

export type GeoAttendance = {
  id: string; employee_id: string; branch_id: string | null;
  punch_type: 'clock_in' | 'clock_out';
  latitude: number; longitude: number; accuracy_metres: number;
  distance_from_branch: number | null; verified: boolean;
  attendance_method: string; server_time: string; client_time: string | null;
  photo_path: string | null; photo_review_status: 'pending' | 'verified' | 'suspicious';
  photo_review_notes: string | null; contingency_notified: boolean;
  notes: string | null; exception_id: string | null; created_at: string;
  hr_employees?: { first_name: string; last_name: string; staff_number: string };
  hr_geo_branches?: { name: string };
};

export type GeoException = {
  id: string; employee_id: string; punch_type: string;
  requested_at: string; reason: string;
  latitude: number | null; longitude: number | null; accuracy_metres: number | null;
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by: string | null; reviewed_at: string | null; review_notes: string | null;
  created_at: string;
  hr_employees?: { first_name: string; last_name: string; staff_number: string };
};

export type GeoAuditLog = {
  id: string; actor_id: string | null; employee_id: string | null;
  action: string; entity_type: string; entity_id: string | null;
  details: Record<string, unknown>; created_at: string;
  hr_employees?: { first_name: string; last_name: string };
};

export type VerifyGeoPunchResult = {
  verified: boolean;
  branch_name?: string;
  distance_metres?: number;
  geo_attendance_id?: string;
  server_time?: string;
  suspicious?: boolean;
  reason?: string;
  nearest_branch?: string;
  nearest_branch_name?: string;
  radius_metres?: number;
  accuracy?: number;
  threshold?: number;
};

// ── Branches ──────────────────────────────────────────────────────────
export function useGeoBranches() {
  return useQuery({
    queryKey: ['hr_geo_branches'],
    queryFn: async () => {
      const { data, error } = await supabase.from('hr_geo_branches').select('*').order('name');
      if (error) throw error;
      return data as GeoBranch[];
    },
  });
}

export function useCreateGeoBranch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (b: Omit<GeoBranch, 'id' | 'created_at' | 'updated_at'>) => {
      const { data, error } = await supabase.from('hr_geo_branches').insert(b).select().single();
      if (error) throw error;
      return data as GeoBranch;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hr_geo_branches'] }),
  });
}

export function useUpdateGeoBranch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...rest }: Partial<GeoBranch> & { id: string }) => {
      const { data, error } = await supabase.from('hr_geo_branches').update(rest).eq('id', id).select().single();
      if (error) throw error;
      return data as GeoBranch;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hr_geo_branches'] }),
  });
}

// ── Employee branch assignments ───────────────────────────────────────
export function useEmployeeBranches(employeeId?: string) {
  return useQuery({
    queryKey: ['hr_employee_branches', employeeId],
    queryFn: async () => {
      let q = supabase.from('hr_employee_branches').select('*, hr_geo_branches(*)');
      if (employeeId) q = q.eq('employee_id', employeeId);
      const { data, error } = await q;
      if (error) throw error;
      return data as EmployeeBranch[];
    },
  });
}

export function useAllEmployeeBranches() {
  return useQuery({
    queryKey: ['hr_employee_branches_all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('hr_employee_branches')
        .select('*, hr_geo_branches(*)')
        .order('created_at');
      if (error) throw error;
      return data as EmployeeBranch[];
    },
  });
}

export function useAssignEmployeeBranch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ employee_id, branch_id, is_primary }: { employee_id: string; branch_id: string; is_primary: boolean }) => {
      const { data, error } = await supabase
        .from('hr_employee_branches')
        .upsert({ employee_id, branch_id, is_primary }, { onConflict: 'employee_id,branch_id' })
        .select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['hr_employee_branches'] }); qc.invalidateQueries({ queryKey: ['hr_employee_branches_all'] }); },
  });
}

export function useRemoveEmployeeBranch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('hr_employee_branches').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['hr_employee_branches'] }); qc.invalidateQueries({ queryKey: ['hr_employee_branches_all'] }); },
  });
}

// ── Geo attendance records ────────────────────────────────────────────
export function useGeoAttendance(filters?: { employee_id?: string; date?: string; verified?: boolean }) {
  return useQuery({
    queryKey: ['hr_geo_attendance', filters],
    queryFn: async () => {
      let q = supabase
        .from('hr_geo_attendance')
        .select('*, hr_employees(first_name,last_name,staff_number), hr_geo_branches(name)')
        .order('server_time', { ascending: false });
      if (filters?.employee_id) q = q.eq('employee_id', filters.employee_id);
      if (filters?.date) {
        q = q.gte('server_time', filters.date + 'T00:00:00').lte('server_time', filters.date + 'T23:59:59');
      }
      if (filters?.verified !== undefined) q = q.eq('verified', filters.verified);
      const { data, error } = await q.limit(200);
      if (error) throw error;
      return data as GeoAttendance[];
    },
  });
}

export function useMyTodayGeoAttendance(employeeId?: string) {
  const today = new Date().toISOString().slice(0, 10);
  return useQuery({
    queryKey: ['my_geo_today', employeeId],
    enabled: !!employeeId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('hr_geo_attendance')
        .select('*')
        .eq('employee_id', employeeId!)
        .gte('server_time', today + 'T00:00:00')
        .lte('server_time', today + 'T23:59:59')
        .order('server_time');
      if (error) throw error;
      return data as GeoAttendance[];
    },
    refetchInterval: 30000,
  });
}

// ── Call the verify_geo_punch RPC ─────────────────────────────────────
export async function verifyGeoPunch(params: {
  employee_id: string;
  latitude: number;
  longitude: number;
  accuracy_metres: number;
  punch_type: 'clock_in' | 'clock_out';
  client_time: string;
  photo_path?: string | null;
}): Promise<VerifyGeoPunchResult> {
  const { data, error } = await supabase.rpc('verify_geo_punch', {
    p_employee_id: params.employee_id,
    p_latitude:    params.latitude,
    p_longitude:   params.longitude,
    p_accuracy:    params.accuracy_metres,
    p_punch_type:  params.punch_type,
    p_client_time: params.client_time,
    p_photo_path:  params.photo_path ?? null,
  });
  if (error) throw error;
  return data as VerifyGeoPunchResult;
}

// ── Photo upload ──────────────────────────────────────────────────────
export async function uploadAttendancePhoto(
  employeeId: string,
  blob: Blob,
  punchType: string,
): Promise<string> {
  const date = new Date().toISOString().slice(0, 10);
  const ts   = Date.now();
  const path = `${employeeId}/${date}/${punchType}_${ts}.jpg`;
  const { error } = await supabase.storage
    .from('geo-attendance-photos')
    .upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}

export async function getPhotoSignedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('geo-attendance-photos')
    .createSignedUrl(path, 3600);
  if (error) throw error;
  return data.signedUrl;
}

// ── Exceptions ────────────────────────────────────────────────────────
export function useGeoExceptions(status?: string) {
  return useQuery({
    queryKey: ['hr_geo_exceptions', status],
    queryFn: async () => {
      let q = supabase
        .from('hr_geo_exceptions')
        .select('*, hr_employees(first_name,last_name,staff_number)')
        .order('created_at', { ascending: false });
      if (status) q = q.eq('status', status);
      const { data, error } = await q;
      if (error) throw error;
      return data as GeoException[];
    },
  });
}

export function useSubmitGeoException() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ex: { employee_id: string; punch_type: string; reason: string; latitude?: number; longitude?: number; accuracy_metres?: number }) => {
      const { data, error } = await supabase.from('hr_geo_exceptions').insert(ex).select().single();
      if (error) throw error;
      return data as GeoException;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hr_geo_exceptions'] }),
  });
}

export function useReviewGeoException() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, review_notes, reviewed_by }: { id: string; status: 'approved' | 'rejected'; review_notes: string; reviewed_by: string }) => {
      const { data, error } = await supabase
        .from('hr_geo_exceptions')
        .update({ status, review_notes, reviewed_by, reviewed_at: new Date().toISOString() })
        .eq('id', id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hr_geo_exceptions'] }),
  });
}

export function useUpdatePhotoReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, photo_review_status, photo_review_notes }: { id: string; photo_review_status: 'pending' | 'verified' | 'suspicious'; photo_review_notes?: string }) => {
      const { data, error } = await supabase
        .from('hr_geo_attendance')
        .update({ photo_review_status, photo_review_notes: photo_review_notes ?? null })
        .eq('id', id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hr_geo_attendance'] }),
  });
}

// ── Audit log ─────────────────────────────────────────────────────────
export function useGeoAuditLog() {
  return useQuery({
    queryKey: ['hr_geo_audit_log'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('hr_geo_audit_log')
        .select('*, hr_employees(first_name,last_name)')
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      return data as GeoAuditLog[];
    },
  });
}
