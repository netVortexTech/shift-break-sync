import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { LockKeyhole } from 'lucide-react';
import { toast } from 'sonner';

export function FirstLoginPasswordDialog() {
  const { changeInitialPassword, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const result = await changeInitialPassword(password, confirmation);
      if (result.error) setError(result.error);
      else toast.success('Your new password has been saved.');
    } catch {
      setError('Could not save your password. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Dialog open>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-lg [&>button]:hidden" onEscapeKeyDown={event => event.preventDefault()} onPointerDownOutside={event => event.preventDefault()} onInteractOutside={event => event.preventDefault()}>
          <DialogHeader>
            <LockKeyhole className="h-7 w-7 text-primary-ink mb-2" />
            <DialogTitle>Choose your password</DialogTitle>
            <DialogDescription>Replace your temporary password with a password of your own.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">New password</Label>
              <Input id="new-password" type="password" autoComplete="new-password" minLength={6} required value={password} onChange={event => setPassword(event.target.value)} disabled={saving} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm password</Label>
              <Input id="confirm-password" type="password" autoComplete="new-password" minLength={6} required value={confirmation} onChange={event => setConfirmation(event.target.value)} disabled={saving} />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={saving}>{saving ? 'Saving...' : 'Save password'}</Button>
            <Button type="button" variant="ghost" className="w-full" disabled={saving} onClick={() => void signOut()}>Sign out</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
