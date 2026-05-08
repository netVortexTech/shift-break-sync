import { useApp } from '@/context/AppContext';
import { generateSlots, formatSlotRange, getShiftDate } from '@/lib/shifts';
import { motion } from 'framer-motion';
import { User, X } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';

interface ScheduleViewProps {
  allowDelete?: boolean;
}

export function ScheduleView({ allowDelete = false }: ScheduleViewProps) {
  const { requests, activeShift, deleteRequest } = useApp();
  const shiftDate = getShiftDate(activeShift);
  const slots = generateSlots(activeShift);
  const [deleting, setDeleting] = useState<string | null>(null);

  const approved = requests.filter(
    r => r.status === 'approved' && r.shift === activeShift && r.date === shiftDate
  );

  const handleDelete = async (id: string, name: string) => {
    setDeleting(id);
    try {
      await deleteRequest(id);
      toast.success(`${name} removed from slot`);
    } catch {
      toast.error('Failed to remove');
    }
    setDeleting(null);
  };

  const slotGroups = slots.map(slot => {
    const range = formatSlotRange(slot);
    const employees = approved.filter(r => r.lunchTime === range);
    return { range, employees };
  }).filter(g => g.employees.length > 0);

  if (slotGroups.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p className="text-sm">No approved schedules yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {slotGroups.map((group, i) => (
        <motion.div
          key={group.range}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05 }}
          className="p-3 rounded-lg bg-card border"
        >
          <p className="font-heading font-semibold text-sm mb-2 text-foreground">{group.range}</p>
          <div className="space-y-1">
            {group.employees.map(emp => (
              <div key={emp.id} className="flex items-center justify-between gap-2 text-sm text-muted-foreground group">
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5" />
                  <span>{emp.employeeName}</span>
                </div>
                {allowDelete && (
                  <button
                    onClick={() => handleDelete(emp.id, emp.employeeName)}
                    disabled={deleting === emp.id}
                    className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                    title="Remove from slot"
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
