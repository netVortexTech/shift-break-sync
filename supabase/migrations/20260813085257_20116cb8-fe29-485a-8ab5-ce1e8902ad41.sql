UPDATE auth.users u SET email_confirmed_at = now()
WHERE EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.id AND r.role = 'admin') AND u.email_confirmed_at IS NULL;