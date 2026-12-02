-- ============================================================
-- HR Roster management
-- Updates shift definitions to match Customer Care roster:
--   DAY 07:00-16:30 | EVE 16:00-22:00 | NGT 19:30-07:30
-- Creates hr_roster_entries for per-day shift assignments.
-- ============================================================

UPDATE public.hr_shift_definitions SET name='DAY', start_time='07:00', end_time='16:30', crosses_midnight=false WHERE name='Day';
UPDATE public.hr_shift_definitions SET name='EVE', start_time='16:00', end_time='22:00', crosses_midnight=false WHERE name='Early';
UPDATE public.hr_shift_definitions SET name='NGT', start_time='19:30', end_time='07:30', crosses_midnight=true  WHERE name='Night';

CREATE TABLE IF NOT EXISTS public.hr_roster_entries (
  id          UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID        NOT NULL REFERENCES public.hr_employees(id) ON DELETE CASCADE,
  work_date   DATE        NOT NULL,
  shift_code  TEXT        NOT NULL CHECK (shift_code IN ('DAY','EVE','NGT','OFF','LEAVE','BREAK')),
  shift_id    UUID        REFERENCES public.hr_shift_definitions(id) ON DELETE SET NULL,
  notes       TEXT,
  created_by  UUID,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(employee_id, work_date)
);

CREATE INDEX IF NOT EXISTS idx_hr_roster_date     ON public.hr_roster_entries(work_date);
CREATE INDEX IF NOT EXISTS idx_hr_roster_emp_date ON public.hr_roster_entries(employee_id, work_date);
ALTER TABLE public.hr_roster_entries ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER hr_roster_updated_at BEFORE UPDATE ON public.hr_roster_entries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE POLICY "roster_hrgm"      ON public.hr_roster_entries FOR ALL    TO authenticated USING (public.hr_is_hr_or_gm()) WITH CHECK (public.hr_is_hr_or_gm());
CREATE POLICY "roster_hod_read"  ON public.hr_roster_entries FOR SELECT TO authenticated
  USING (employee_id IN (SELECT id FROM public.hr_employees WHERE public.hr_is_hod_of_department(department_id)));
CREATE POLICY "roster_self_read" ON public.hr_roster_entries FOR SELECT TO authenticated
  USING (employee_id = public.hr_get_my_employee_id());
ALTER PUBLICATION supabase_realtime ADD TABLE public.hr_roster_entries;
