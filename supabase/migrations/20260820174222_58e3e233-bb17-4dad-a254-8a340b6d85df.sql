CREATE OR REPLACE FUNCTION public.confirm_user_on_admin_grant()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE auth.users
  SET email_confirmed_at = COALESCE(email_confirmed_at, now()), updated_at = now()
  WHERE id = NEW.user_id AND email_confirmed_at IS NULL;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.confirm_user_on_admin_grant() FROM anon, authenticated, public;

DROP TRIGGER IF EXISTS confirm_user_on_admin_grant_trg ON public.user_roles;
CREATE TRIGGER confirm_user_on_admin_grant_trg
AFTER INSERT ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.confirm_user_on_admin_grant();