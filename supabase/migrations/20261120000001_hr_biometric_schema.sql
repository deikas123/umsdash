-- ============================================================
-- HR Biometric / ZKTeco integration schema
-- Tables: hr_biometric_devices, hr_shift_definitions,
--         hr_employee_shifts, hr_biometric_logs
-- Extends: hr_employees.zk_uid
-- ============================================================

-- hr_biometric_devices
CREATE TABLE IF NOT EXISTS public.hr_biometric_devices (
  id          UUID          NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name        TEXT          NOT NULL,
  site        TEXT          NOT NULL,
  ip_address  TEXT          NOT NULL,
  port        INT           NOT NULL DEFAULT 4370,
  zk_serial   TEXT,
  is_active   BOOLEAN       NOT NULL DEFAULT true,
  last_sync   TIMESTAMPTZ,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);
ALTER TABLE public.hr_biometric_devices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "bio_dev_hrgm" ON public.hr_biometric_devices FOR ALL TO authenticated USING (public.hr_is_hr_or_gm()) WITH CHECK (public.hr_is_hr_or_gm());
CREATE POLICY "bio_dev_read" ON public.hr_biometric_devices FOR SELECT TO authenticated USING (true);

-- hr_shift_definitions
CREATE TABLE IF NOT EXISTS public.hr_shift_definitions (
  id               UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name             TEXT        NOT NULL UNIQUE,
  start_time       TIME        NOT NULL,
  end_time         TIME        NOT NULL,
  crosses_midnight BOOLEAN     NOT NULL DEFAULT false,
  grace_minutes    INT         NOT NULL DEFAULT 15,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.hr_shift_definitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "bio_shift_hrgm" ON public.hr_shift_definitions FOR ALL TO authenticated USING (public.hr_is_hr_or_gm()) WITH CHECK (public.hr_is_hr_or_gm());
CREATE POLICY "bio_shift_read" ON public.hr_shift_definitions FOR SELECT TO authenticated USING (true);

INSERT INTO public.hr_shift_definitions (name, start_time, end_time, crosses_midnight, grace_minutes) VALUES
  ('Day',   '08:00', '17:00', false, 15),
  ('Early', '07:00', '16:00', false, 15),
  ('Night', '19:00', '07:30', true,  15)
ON CONFLICT (name) DO NOTHING;

-- hr_employee_shifts
CREATE TABLE IF NOT EXISTS public.hr_employee_shifts (
  id             UUID  NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id    UUID  NOT NULL REFERENCES public.hr_employees(id) ON DELETE CASCADE,
  shift_id       UUID  NOT NULL REFERENCES public.hr_shift_definitions(id) ON DELETE RESTRICT,
  effective_from DATE  NOT NULL DEFAULT CURRENT_DATE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(employee_id, effective_from)
);
ALTER TABLE public.hr_employee_shifts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "bio_empshift_hrgm" ON public.hr_employee_shifts FOR ALL TO authenticated USING (public.hr_is_hr_or_gm()) WITH CHECK (public.hr_is_hr_or_gm());
CREATE POLICY "bio_empshift_self" ON public.hr_employee_shifts FOR SELECT TO authenticated USING (employee_id = public.hr_get_my_employee_id());

-- hr_biometric_logs
CREATE TABLE IF NOT EXISTS public.hr_biometric_logs (
  id                   UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  device_id            UUID        NOT NULL REFERENCES public.hr_biometric_devices(id) ON DELETE CASCADE,
  employee_id          UUID        REFERENCES public.hr_employees(id) ON DELETE SET NULL,
  zk_uid               INT         NOT NULL,
  punch_time           TIMESTAMPTZ NOT NULL,
  punch_type           TEXT        NOT NULL DEFAULT 'check_in',
  raw_data             JSONB,
  synced_to_attendance BOOLEAN     NOT NULL DEFAULT false,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(device_id, zk_uid, punch_time)
);
ALTER TABLE public.hr_biometric_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "bio_logs_hrgm" ON public.hr_biometric_logs FOR ALL TO authenticated USING (public.hr_is_hr_or_gm()) WITH CHECK (public.hr_is_hr_or_gm());
CREATE POLICY "bio_logs_self" ON public.hr_biometric_logs FOR SELECT TO authenticated USING (employee_id = public.hr_get_my_employee_id());

-- Extend hr_employees with ZKTeco UID (unique fingerprint/face ID)
ALTER TABLE public.hr_employees ADD COLUMN IF NOT EXISTS zk_uid INT UNIQUE;

-- updated_at trigger on devices
DROP TRIGGER IF EXISTS hr_biodev_updated_at ON public.hr_biometric_devices;
CREATE TRIGGER hr_biodev_updated_at BEFORE UPDATE ON public.hr_biometric_devices
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
