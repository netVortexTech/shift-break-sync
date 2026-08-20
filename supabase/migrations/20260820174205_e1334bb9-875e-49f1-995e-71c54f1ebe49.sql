UPDATE auth.users SET email_confirmed_at = now(), updated_at = now()
WHERE email_confirmed_at IS NULL
  AND id IN (SELECT user_id FROM public.user_roles WHERE role = 'admin');