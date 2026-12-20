import { useApp, SheetSyncError } from '@/context/AppContext';
import { generateSlots, formatSlotRange, getShiftDate } from '@/lib/shifts';
import { motion } from 'framer-motion';
import { User, X, CalendarX } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/ConfirmDialog';

interface ScheduleViewProps {
  allowDelete?: boolean;
}

type Pending = { id: string; name: string; range: string };

export function ScheduleView({ allowDelete = false }: ScheduleViewProps) {
  const { requests, activeShift, deleteRequest, ready } = useApp();
  const shiftDate = getShiftDate(activeShift);
  const slots = generateSlots(activeShift);
  const [toRemove, setToRemove] = useState<Pending | null>(null);

  const approved = requests.filter(
    r => r.status === 'approved' && r.shift === activeShift && r.date === shiftDate
  );

  const confirmRemove = async () => {
    if (!toRemove) return;
    try {
      await deleteRequest(toRemove.id);
      toast.success(`${toRemove.name} removed from ${toRemove.range}`);
    } catch (e) {
      if (e instanceof SheetSyncError) {
        toast.warning(`${toRemove.name} was removed, but Google Sheets didn't update. Use Re-sync to try again.`);
        return;
      }
      toast.error(`Couldn't remove ${toRemove.name}. Check your connection and try again.`);
      throw e;
    }
  };

  const slotGroups = slots.map(slot => {
    const range = formatSlotRange(slot);
    const employees = approved.filter(r => r.lunchTime === range);
    return { range, employees };
  }).filter(g => g.employees.length > 0);

  if (!ready) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading schedule">
        {[0, 1, 2].map(i => <Skeleton key={i} className="h-20 w-full rounded-lg" />)}
      </div>
    );
  }

  if (slotGroups.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <CalendarX className="w-8 h-8 mx-auto mb-2 opacity-40" />
        <p className="text-sm font-medium text-foreground">No approved breaks yet</p>
        <p className="text-xs">Approved lunch breaks for this shift appear here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {allowDelete && (
        <ConfirmDialog
          open={!!toRemove}
          onOpenChange={open => { if (!open) setToRemove(null); }}
          title="Remove from the schedule?"
          description={toRemove ? `${toRemove.name} will be removed from ${toRemove.range} and will need to book again.` : ''}
          confirmLabel="Remove"
          onConfirm={confirmRemove}
        />
      )}
      {slotGroups.map((group, i) => (
        <motion.div
          key={group.range}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05 }}
          className="p-3 rounded-lg bg-card border"
        >
          <div className="flex items-center justify-between mb-2">
            <p className="font-heading font-semibold text-sm text-foreground">{group.range}</p>
            <span className="text-[11px] font-medium text-muted-foreground">{group.employees.length} booked</span>
          </div>
          <div className="space-y-1">
            {group.employees.map(emp => (
              <div key={emp.id} className="flex items-center justify-between gap-2 text-sm text-muted-foreground group">
                <div className="flex items-center gap-2 min-w-0">
                  <User className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{emp.employeeName}</span>
                </div>
                {allowDelete && (
                  <button
                    type="button"
                    onClick={() => setToRemove({ id: emp.id, name: emp.employeeName, range: group.range })}
                    className="p-2 -m-1 sm:p-1 sm:m-0 rounded transition-all hover:bg-destructive/10 hover:text-destructive active:scale-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
                    title="Remove from slot"
                    aria-label={`Remove ${emp.employeeName} from ${group.range}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </motion.div>
      ))}
    </div>
  );
}
