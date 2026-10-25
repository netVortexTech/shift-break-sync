import type { User } from '@supabase/supabase-js';

export function needsPasswordChange(user: Pick<User, 'user_metadata'> | null) {
  return user?.user_metadata?.must_change_password === true;
}

export function validateNewPassword(password: string, confirmation: string, currentPassword?: string) {
  if (password.length < 6) return 'Use at least 6 characters.';
  if (password !== confirmation) return 'Passwords do not match.';
  if (currentPassword && password === currentPassword) return 'Choose a different password from your temporary password.';
  return null;
}