
-- 1) Restrict app_settings SELECT: hide spreadsheet_id from public, allow admins full read
DROP POLICY IF EXISTS "Anyone can read settings" ON public.app_settings;

CREATE POLICY "Public can read non-sensitive settings"
ON public.app_settings
FOR SELECT
TO public
USING (key <> 'spreadsheet_id');

CREATE POLICY "Admins can read all settings"
ON public.app_settings
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 2) Validate employee_name on lunch_requests inserts (prevents slot squatting with fake names)
CREATE OR REPLACE FUNCTION public.validate_employee_name()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.employees WHERE name = NEW.employee_name) THEN
    RAISE EXCEPTION 'Invalid employee name: %', NEW.employee_name;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_employee_name_trigger ON public.lunch_requests;
CREATE TRIGGER validate_employee_name_trigger
BEFORE INSERT ON public.lunch_requests
FOR EACH ROW EXECUTE FUNCTION public.validate_employee_name();

-- 3) Lock down EXECUTE on SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.validate_employee_name() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.check_slot_capacity() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_all_users() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.delete_user(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;

-- 4) Stop broadcasting user_roles over Realtime
ALTER PUBLICATION supabase_realtime DROP TABLE public.user_roles;
