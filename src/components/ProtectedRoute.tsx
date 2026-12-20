import { useAuth } from '@/context/AuthContext';
import { Navigate } from 'react-router-dom';
import { FirstLoginPasswordDialog } from '@/components/FirstLoginPasswordDialog';
import { needsPasswordChange } from '@/lib/password-change';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, isAdmin } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <img src="/betpawa-logo.svg" alt="betPawa" className="w-20 h-20" />
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-destructive/10 mb-4">
            <svg className="w-7 h-7 text-destructive" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" /></svg>
          </div>
          <h1 className="font-heading text-xl font-bold text-foreground mb-2">Access Denied</h1>
          <p className="text-sm text-muted-foreground mb-4">Your account is not approved as an admin yet. Ask an existing admin to grant you access.</p>
          <a href="/" className="text-primary-ink hover:underline text-sm font-medium">← Back to Employee Page</a>
        </div>
      </div>
    );
  }

  if (needsPasswordChange(user)) return <FirstLoginPasswordDialog />;

  return <>{children}</>;
}
