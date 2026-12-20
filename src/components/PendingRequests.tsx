import { useState } from 'react';
import { useApp, SheetSyncError } from '@/context/AppContext';
import { getShiftDate } from '@/lib/shifts';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Check, X, Clock, Inbox } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

type Action = 'approve' | 'reject';

export function PendingRequests() {
  const { requests, approveRequest, rejectRequest, activeShift, ready } = useApp();
  const shiftDate = getShiftDate(activeShift);
  const [acting, setActing] = useState<Record<string, Action>>({});

  const pending = requests.filter(
    r => r.status === 'pending' && r.shift === activeShift && r.date === shiftDate
  );

  const handle = async (id: string, name: string, slot: string, action: Action) => {
    if (acting[id]) return;
    setActing(prev => ({ ...prev, [id]: action }));
    try {
      if (action === 'approve') {
        await approveRequest(id);
        toast.success(`Approved ${name} for ${slot}`);
      } else {
        await rejectRequest(id);
        toast.success(`Rejected ${name}'s request`);
      }
    } catch (e) {
      if (e instanceof SheetSyncError) {
        toast.warning(`Approved ${name}, but Google Sheets didn't update. Use Re-sync to try again.`);
      } else {
        toast.error(`Couldn't ${action} ${name}'s request. Check your connection and try again.`);
      }
    } finally {
      setActing(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  if (!ready) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label="Loading requests">
        {[0, 1, 2].map(i => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}
      </div>
    );
  }

  if (pending.length === 0) {
    return (
      <div className="text-center py-10 text-muted-foreground">
        <Inbox className="w-9 h-9 mx-auto mb-2 opacity-40" />
        <p className="text-sm font-medium text-foreground">All caught up</p>
        <p className="text-xs">No pending requests for this shift.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <AnimatePresence initial={false}>
        {pending.map(req => {
          const action = acting[req.id];
          return (
            <motion.div
              key={req.id}
              layout
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-slot-pending-bg border border-slot-pending/20"
            >
              <div className="min-w-0">
                <p className="font-medium text-sm text-foreground truncate">{req.employeeName}</p>
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {req.lunchTime}
                </p>
              </div>
              <div className="flex gap-1.5 w-full sm:w-auto">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-10 sm:h-8 flex-1 sm:flex-none gap-1 border-slot-available/50 text-slot-available hover:bg-slot-available-bg hover:text-slot-available"
                  loading={action === 'approve'}
                  disabled={!!action}
                  onClick={() => handle(req.id, req.employeeName, req.lunchTime, 'approve')}
                  aria-label={`Approve ${req.employeeName}`}
                >
                  {action !== 'approve' && <Check className="w-4 h-4" />}
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-10 sm:h-8 flex-1 sm:flex-none gap-1 border-destructive/50 text-destructive hover:bg-slot-full-bg hover:text-destructive"
                  loading={action === 'reject'}
                  disabled={!!action}
                  onClick={() => handle(req.id, req.employeeName, req.lunchTime, 'reject')}
                  aria-label={`Reject ${req.employeeName}`}
                >
                  {action !== 'reject' && <X className="w-4 h-4" />}
                  Reject
                </Button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
