import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { SHIFTS } from '@/lib/shifts';
import { ShiftName } from '@/types/lunch';
import { Sun, Moon, Sunset, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const shiftIcons: Record<ShiftName, typeof Sun> = {
  morning: Sun,
  afternoon: Sunset,
  night: Moon,
};

export function ShiftSelector() {
  const { activeShift, setActiveShift } = useApp();
  const [switching, setSwitching] = useState<ShiftName | null>(null);

  const select = async (key: ShiftName) => {
    if (key === activeShift || switching) return;
    const previous = activeShift;
    setSwitching(key);
    try {
      await setActiveShift(key);
      toast.success(`Active shift: ${SHIFTS[key].label}`);
    } catch {
      setActiveShift(previous).catch(() => undefined);
      toast.error("Couldn't change the shift. Check your connection and try again.");
    } finally {
      setSwitching(null);
    }
  };

  return (
    <div className="grid grid-cols-3 gap-2 w-full sm:flex sm:flex-wrap sm:w-auto" role="group" aria-label="Active shift">
      {(Object.keys(SHIFTS) as ShiftName[]).map(key => {
        const shift = SHIFTS[key];
        const Icon = shiftIcons[key];
        const isActive = activeShift === key;
        const isSwitching = switching === key;

        return (
          <button
            key={key}
            type="button"
            onClick={() => select(key)}
            disabled={!!switching}
            aria-pressed={isActive}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 sm:py-2.5 min-h-[52px] sm:min-h-0 rounded-xl text-xs sm:text-sm text-center leading-tight font-medium transition-all duration-200 active:scale-[0.97] disabled:cursor-wait ${
              isActive
                ? 'bg-primary text-primary-foreground shadow-md'
                : 'bg-card text-muted-foreground hover:bg-secondary hover:text-foreground border'
            }`}
          >
            {isSwitching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Icon className="w-4 h-4" />}
            {shift.label}
          </button>
        );
      })}
    </div>
  );
}
