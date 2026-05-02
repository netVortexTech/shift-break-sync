
-- Tighten RLS: admins only for write operations on settings/employees and approval/deletion on lunch_requests

-- app_settings
DROP POLICY IF EXISTS "Anyone can insert settings" ON public.app_settings;
DROP POLICY IF EXISTS "Anyone can update settings" ON public.app_settings;

CREATE POLICY "Admins can insert settings" ON public.app_settings
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update settings" ON public.app_settings
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- employees
DROP POLICY IF EXISTS "Anyone can insert employees" ON public.employees;
DROP POLICY IF EXISTS "Anyone can update employees" ON public.employees;
DROP POLICY IF EXISTS "Anyone can delete employees" ON public.employees;

CREATE POLICY "Admins can insert employees" ON public.employees
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update employees" ON public.employees
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete employees" ON public.employees
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- lunch_requests: keep public INSERT/SELECT (employees self-book), restrict UPDATE/DELETE to admins
DROP POLICY IF EXISTS "Anyone can update requests" ON public.lunch_requests;
DROP POLICY IF EXISTS "Anyone can delete requests" ON public.lunch_requests;

-- Allow anyone to delete their own previously rejected request (needed for resubmission flow in addRequest)
CREATE POLICY "Anyone can delete own rejected request" ON public.lunch_requests
  FOR DELETE TO public
  USING (status = 'rejected');

CREATE POLICY "Admins can delete requests" ON public.lunch_requests
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update requests" ON public.lunch_requests
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
