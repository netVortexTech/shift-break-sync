import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { toast } from 'sonner';
import { ShieldCheck, ShieldX, Trash2, Download, Hourglass, RefreshCw, AlertCircle, UserRound } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { downloadXlsx } from '@/lib/excel';

interface UserWithRole {
  id: string;
  email: string;
  created_at: string;
  isAdmin: boolean;
}

type Confirm = { kind: 'revoke' | 'delete'; user: UserWithRole } | null;

export function AdminManager() {
  const { user, onlineIds } = useAuth();
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [acting, setActing] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);

  const fetchUsers = useCallback(async () => {
    const { data: allUsers, error } = await supabase.rpc('get_all_users');
    if (error) {
      setLoadError(true);
      setLoading(false);
      return;
    }

    const { data: roles } = await supabase.from('user_roles').select('user_id');
    const adminIds = new Set((roles || []).map(r => r.user_id));

    setUsers(
      (allUsers || []).map((u: any) => ({
        id: u.id,
        email: u.email,
        created_at: u.created_at,
        isAdmin: adminIds.has(u.id),
      }))
    );
    setLoadError(false);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchUsers();

    // Real-time subscription for user_roles changes
    const channel = supabase.channel('admin-roles-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_roles' }, () => {
        fetchUsers();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchUsers]);

  const retry = () => {
    setLoading(true);
    setLoadError(false);
    fetchUsers();
  };

  const grantAdmin = async (target: UserWithRole) => {
    if (acting) return;
    setActing(target.id);
    const { error } = await supabase.from('user_roles').insert({ user_id: target.id, role: 'admin' as any, granted_by: user?.id });
    if (error) {
      toast.error(`Couldn't give ${target.email} supervisor access. Try again.`);
    } else {
      toast.success(`${target.email} is now a supervisor`);
      setUsers(prev => prev.map(u => u.id === target.id ? { ...u, isAdmin: true } : u));
    }
    setActing(null);
  };

  const revokeAdmin = async (target: UserWithRole) => {
    setActing(target.id);
    const { error } = await supabase.from('user_roles').delete().eq('user_id', target.id).eq('role', 'admin');
    setActing(null);
    if (error) {
      toast.error(`Couldn't revoke access for ${target.email}. Try again.`);
      throw error;
    }
    toast.success(`Supervisor access revoked for ${target.email}`);
    setUsers(prev => prev.map(u => u.id === target.id ? { ...u, isAdmin: false } : u));
  };

  const deleteUser = async (target: UserWithRole) => {
    setActing(target.id);
    const { error } = await supabase.rpc('delete_user', { _user_id: target.id });
    setActing(null);
    if (error) {
      toast.error(`Couldn't delete ${target.email}. Try again.`);
      throw error;
    }
    setUsers(prev => prev.filter(u => u.id !== target.id));
    toast.success(`${target.email} was deleted`);
  };

  const handleDownload = () => {
    downloadXlsx('supervisors.xlsx', 'Supervisors', users.map(u => ({
      Name: u.email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
      Email: u.email,
      Status: u.isAdmin ? 'Supervisor' : 'Pending approval',
      'Signed up': new Date(u.created_at).toLocaleDateString(),
    })));
    toast.success('Supervisor list downloaded');
  };

  if (loading) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label="Loading supervisors">
        {[0, 1, 2].map(i => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center text-center gap-2 py-6 rounded-xl border border-destructive/30 bg-destructive/5">
        <AlertCircle className="w-6 h-6 text-destructive" />
        <p className="text-sm font-medium">Couldn't load the user list</p>
        <p className="text-xs text-muted-foreground">Check your connection, then try again.</p>
        <Button size="sm" variant="outline" className="gap-1.5 mt-1" onClick={retry}>
          <RefreshCw className="w-3.5 h-3.5" /> Try again
        </Button>
      </div>
    );
  }

  if (users.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-4">No registered users found.</p>;
  }

  return (
    <div className="space-y-2">
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={open => { if (!open) setConfirm(null); }}
        title={confirm?.kind === 'delete' ? 'Delete this account?' : 'Revoke supervisor access?'}
        description={
          confirm?.kind === 'delete'
            ? `${confirm.user.email} will be permanently deleted and can't sign in again. This can't be undone.`
            : `${confirm?.user.email ?? ''} will lose access to the Supervisor Dashboard. You can approve them again later.`
        }
        confirmLabel={confirm?.kind === 'delete' ? 'Delete account' : 'Revoke access'}
        onConfirm={() => (confirm?.kind === 'delete' ? deleteUser(confirm.user) : confirm ? revokeAdmin(confirm.user) : undefined)}
      />

      <div className="flex justify-end">
        <Button size="sm" variant="outline" className="gap-1.5" onClick={handleDownload}>
          <Download className="w-3.5 h-3.5" /> Download Excel
        </Button>
      </div>
      {users.map(u => {
        const online = onlineIds.has(u.id);
        const isMe = u.id === user?.id;
        return (
          <div
            key={u.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background px-4 py-3 transition-colors hover:border-primary/40"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <span className="w-9 h-9 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                  <UserRound className="w-4 h-4" />
                </span>
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-background ${online ? 'bg-primary' : 'bg-muted-foreground/40'}`}
                  aria-hidden
                />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{u.email}</p>
                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                  {u.isAdmin ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slot-available-bg text-slot-available px-2 py-0.5 text-[11px] font-medium">
                      <ShieldCheck className="w-3 h-3" /> Supervisor
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slot-warning-bg text-slot-warning px-2 py-0.5 text-[11px] font-medium">
                      <Hourglass className="w-3 h-3" /> Pending approval
                    </span>
                  )}
                  <span className={`text-[11px] ${online ? 'text-primary-ink font-medium' : 'text-muted-foreground'}`}>
                    {online ? 'Online' : 'Offline'}
                  </span>
                </div>
              </div>
            </div>
            <div className="shrink-0 w-full sm:w-auto flex justify-end">
              {isMe ? (
                <span className="text-xs text-muted-foreground italic">You</span>
              ) : (
                <div className="flex items-center gap-1.5">
                  {u.isAdmin ? (
                    <Button
                      size="sm"
                      variant="destructive"
                      className="gap-1.5"
                      disabled={!!acting}
                      onClick={() => setConfirm({ kind: 'revoke', user: u })}
                    >
                      <ShieldX className="w-3.5 h-3.5" />
                      Revoke
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      className="gap-1.5"
                      loading={acting === u.id}
                      disabled={!!acting}
                      onClick={() => grantAdmin(u)}
                    >
                      {acting !== u.id && <ShieldCheck className="w-3.5 h-3.5" />}
                      Approve
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5 border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={!!acting}
                    onClick={() => setConfirm({ kind: 'delete', user: u })}
                    aria-label={`Delete ${u.email}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
