import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Tables, TablesInsert, TablesUpdate } from '@/hr/integrations/supabase/types';

// ============ BIOMETRIC DEVICES ============
export type DbBiometricDevice = Tables<'biometric_devices'>;

export function useBiometricDevices() {
  return useQuery({
    queryKey: ['biometric_devices'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('hr_biometric_devices')
        .select('*')
        .order('site')
        .order('name');
      if (error) throw error;
      return data as DbBiometricDevice[];
    },
  });
}

export function useCreateBiometricDevice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (device: TablesInsert<'biometric_devices'>) => {
      const { data, error } = await supabase
        .from('hr_biometric_devices')
        .insert(device)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['biometric_devices'] }),
  });
}

export function useUpdateBiometricDevice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: TablesUpdate<'biometric_devices'> & { id: string }) => {
      const { data, error } = await supabase
        .from('hr_biometric_devices')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['biometric_devices'] }),
  });
}

export function useDeleteBiometricDevice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('hr_biometric_devices').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['biometric_devices'] }),
  });
}

// ============ SHIFT DEFINITIONS ============
export type DbShiftDefinition = Tables<'shift_definitions'>;

export function useShiftDefinitions() {
  return useQuery({
    queryKey: ['shift_definitions'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('hr_shift_definitions')
        .select('*')
        .order('name');
      if (error) throw error;
      return data as DbShiftDefinition[];
    },
  });
}

export function useCreateShiftDefinition() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (shift: TablesInsert<'shift_definitions'>) => {
      const { data, error } = await supabase
        .from('hr_shift_definitions')
        .insert(shift)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shift_definitions'] }),
  });
}

export function useUpdateShiftDefinition() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: TablesUpdate<'shift_definitions'> & { id: string }) => {
      const { data, error } = await supabase
        .from('hr_shift_definitions')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shift_definitions'] }),
  });
}

// ============ EMPLOYEE SHIFTS ============
export type DbEmployeeShift = Tables<'employee_shifts'> & {
  hr_shift_definitions?: { name: string; start_time: string; end_time: string } | null;
  hr_employees?: { first_name: string; last_name: string; staff_number: string } | null;
};

export function useEmployeeShifts() {
  return useQuery({
    queryKey: ['employee_shifts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('hr_employee_shifts')
        .select('*, hr_shift_definitions(name,start_time,end_time), hr_employees(first_name,last_name,staff_number)');
      if (error) throw error;
      return data as DbEmployeeShift[];
    },
  });
}

export function useAssignEmployeeShift() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (assignment: TablesInsert<'employee_shifts'>) => {
      const { data, error } = await supabase
        .from('hr_employee_shifts')
        .upsert(assignment, { onConflict: 'employee_id,effective_from' })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employee_shifts'] }),
  });
}

// ============ EMPLOYEE CURRENT SHIFT ============
export type DbEmployeeCurrentShift = {
  shift_id: string;
  effective_from: string;
  hr_shift_definitions: { name: string; start_time: string; end_time: string } | null;
};

export function useEmployeeCurrentShift(employeeId?: string) {
  return useQuery({
    queryKey: ['employee_current_shift', employeeId],
    enabled: !!employeeId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('hr_employee_shifts')
        .select('shift_id, effective_from, hr_shift_definitions(name,start_time,end_time)')
        .eq('employee_id', employeeId!)
        .order('effective_from', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as DbEmployeeCurrentShift | null;
    },
  });
}

// ============ BIOMETRIC LOGS ============
export type DbBiometricLog = Tables<'biometric_logs'> & {
  hr_biometric_devices?: { name: string; site: string } | null;
  hr_employees?: { first_name: string; last_name: string; staff_number: string } | null;
};

export function useBiometricLogs(filters?: { date?: string; deviceId?: string; dateFrom?: string; dateTo?: string; employeeId?: string; limit?: number }) {
  return useQuery({
    queryKey: ['biometric_logs', filters],
    queryFn: async () => {
      let query = supabase
        .from('hr_biometric_logs')
        .select('*, hr_biometric_devices(name,site), hr_employees(first_name,last_name,staff_number)')
        .order('punch_time', { ascending: false })
        .limit(filters?.limit ?? 200);
      if (filters?.date) query = query.eq('date::date' as any, filters.date);
      if (filters?.deviceId) query = query.eq('device_id', filters.deviceId);
      if (filters?.dateFrom) query = query.gte('punch_time', `${filters.dateFrom}T00:00:00+03:00`);
      if (filters?.dateTo) query = query.lte('punch_time', `${filters.dateTo}T23:59:59+03:00`);
      if (filters?.employeeId) query = query.eq('employee_id', filters.employeeId);
      const { data, error } = await query;
      if (error) throw error;
      return data as DbBiometricLog[];
    },
  });
}

// ============ ROSTER ENTRIES ============
export type ShiftCode = 'DAY' | 'EVE' | 'NGT' | 'OFF' | 'LEAVE' | 'BREAK';

export type DbRosterEntry = {
  id: string;
  employee_id: string;
  work_date: string;
  shift_code: ShiftCode;
  shift_id: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export function useRosterEntries(year: number, month: number) {
  const from = `${year}-${String(month).padStart(2,'0')}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const to   = `${year}-${String(month).padStart(2,'0')}-${String(lastDay).padStart(2,'0')}`;
  return useQuery({
    queryKey: ['hr_roster_entries', year, month],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('hr_roster_entries')
        .select('*')
        .gte('work_date', from)
        .lte('work_date', to)
        .order('work_date');
      if (error) throw error;
      return data as DbRosterEntry[];
    },
  });
}

export function useUpsertRosterEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (entry: { employee_id: string; work_date: string; shift_code: ShiftCode; notes?: string }) => {
      const { data, error } = await supabase
        .from('hr_roster_entries')
        .upsert(entry, { onConflict: 'employee_id,work_date' })
        .select()
        .single();
      if (error) throw error;
      return data as DbRosterEntry;
    },
    onSuccess: (_d, vars) => {
      const d = new Date(vars.work_date);
      qc.invalidateQueries({ queryKey: ['hr_roster_entries', d.getFullYear(), d.getMonth() + 1] });
    },
  });
}

export function useDeleteRosterEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ employee_id, work_date }: { employee_id: string; work_date: string }) => {
      const { error } = await supabase.from('hr_roster_entries').delete().eq('employee_id', employee_id).eq('work_date', work_date);
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      const d = new Date(vars.work_date);
      qc.invalidateQueries({ queryKey: ['hr_roster_entries', d.getFullYear(), d.getMonth() + 1] });
    },
  });
}

export function useBulkUpsertRoster() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (entries: { employee_id: string; work_date: string; shift_code: ShiftCode }[]) => {
      if (entries.length === 0) return;
      const { error } = await supabase.from('hr_roster_entries').upsert(entries, { onConflict: 'employee_id,work_date' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hr_roster_entries'] }),
  });
}
