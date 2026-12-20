import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { SlotGrid } from '@/components/SlotGrid';
import { ScheduleView } from '@/components/ScheduleView';
import { WelcomeParticles } from '@/components/WelcomeParticles';
import { SHIFTS } from '@/lib/shifts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { CalendarCheck, Send, Shield, EyeOff, Search, UserRound, Check, Clock, ListChecks, CalendarDays } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getShiftDate } from '@/lib/shifts';

export default function EmployeePage() {
  const { employees, activeShift, addRequest, requests, slotsVisible } = useApp();

  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [selectedSlot, setSelectedSlot] = useState('');
  const [search, setSearch] = useState('');

  const shiftDate = getShiftDate(activeShift);
  const todayLabel = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

  // Filter employees based on search input
  const filteredEmployees = employees.filter(name =>
    name.toLowerCase().includes(search.toLowerCase())
  );

  const hasExisting = selectedEmployee && requests.some(
    r =>
      r.employeeName === selectedEmployee &&
      r.shift === activeShift &&
      r.date === shiftDate &&
      r.status !== 'rejected'
  );

  const steps = [
    { n: 1, label: 'Your name', done: !!selectedEmployee },
    { n: 2, label: 'Pick a slot', done: !!selectedSlot },
    { n: 3, label: 'Submit', done: false },
  ];

  const handleSubmit = async () => {
    if (!selectedEmployee || !selectedSlot) {
      toast.error('Please select your name and a time slot');
      return;
    }

    if (hasExisting) {
      toast.error('You already have a request for this shift');
      return;
    }

    try {
      await addRequest(selectedEmployee, selectedSlot);
      toast.success('Request submitted for approval!');
      setSelectedSlot('');
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.includes('full') || msg.includes('maximum')) {
        toast.error('This slot is already full. Please choose another one.');
      } else if (msg.includes('already has a request')) {
        toast.error('You already have a request for this shift. Only one slot per shift is allowed.');
      } else {
        toast.error('Failed to submit request. Please try again.');
      }
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <WelcomeParticles area="site" />

      {/* Header */}
      <header className="bg-header text-header-foreground border-b-4 border-primary">
        <div className="max-w-5xl mx-auto px-4 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <motion.img
              src="/betpawa-logo.svg"
              alt="betPawa"
              className="w-12 h-12 shrink-0"
              initial={{ rotate: -8, scale: 0.9 }}
              animate={{ rotate: 0, scale: 1 }}
              whileHover={{ rotate: -6, scale: 1.06 }}
              transition={{ type: 'spring', stiffness: 260, damping: 14 }}
            />
            <div className="min-w-0">
              <h1 className="font-heading text-xl sm:text-2xl font-bold leading-tight truncate">Lunch Break Scheduler</h1>
              <p className="text-header-foreground/70 text-xs sm:text-sm flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{todayLabel} • {SHIFTS[activeShift].label}</span>
              </p>
            </div>
          </div>

          <Link
            to="/admin"
            className="group shrink-0 flex items-center gap-2 text-sm font-medium border border-header-foreground/30 rounded-lg px-3 py-2 transition-all hover:border-primary hover:bg-primary hover:text-primary-foreground"
          >
            <Shield className="w-4 h-4 transition-transform group-hover:scale-110" />
            <span className="hidden sm:inline">Supervisor</span>
          </Link>
        </div>
      </header>

      <div className="max-w-5xl w-full mx-auto px-4 py-6 flex-1">
        {/* Active shift + booking status */}
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-primary text-primary-foreground shadow-md">
            <CalendarCheck className="w-4 h-4" />
            {SHIFTS[activeShift].label}
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border bg-card">
            <span className="relative flex h-2.5 w-2.5">
              {slotsVisible && <span className="absolute inline-flex h-full w-full rounded-full bg-primary opacity-75 animate-ping" />}
              <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${slotsVisible ? 'bg-primary' : 'bg-muted-foreground/40'}`} />
            </span>
            {slotsVisible ? 'Booking open' : 'Booking not open yet'}
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6 items-start">
          {/* LEFT SIDE */}
          <div className="lg:col-span-2 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card rounded-2xl border p-5 sm:p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <h2 className="font-heading font-semibold text-lg flex items-center gap-2">
                  <CalendarCheck className="w-5 h-5 text-primary-ink" />
                  Book Your Lunch
                </h2>

                {/* Steps */}
                <ol className="flex items-center gap-2 text-xs" aria-label="Booking steps">
                  {steps.map((s, i) => (
                    <li key={s.n} className="flex items-center gap-2">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center font-bold transition-colors ${
                          s.done ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {s.done ? <Check className="w-3.5 h-3.5" /> : s.n}
                      </span>
                      <span className={`hidden sm:inline ${s.done ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>{s.label}</span>
                      {i < steps.length - 1 && <span className="w-4 sm:w-6 h-px bg-border" />}
                    </li>
                  ))}
                </ol>
              </div>

              {/* NAME INPUT (AUTOCOMPLETE) */}
              <div className="mb-5">
                <label htmlFor="employee-search" className="block text-sm font-medium text-muted-foreground mb-2">
                  Your Name
                </label>

                <div className="relative w-full max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="employee-search"
                    placeholder="Type your name..."
                    value={search}
                    autoComplete="off"
                    className="pl-9"
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setSelectedEmployee('');
                    }}
                  />

                  {search && !selectedEmployee && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="absolute z-50 w-full mt-1 bg-card border rounded-lg shadow-lg max-h-56 overflow-y-auto py-1"
                    >
                      {filteredEmployees.length > 0 ? (
                        filteredEmployees.map(name => (
                          <button
                            type="button"
                            key={name}
                            onClick={() => {
                              setSelectedEmployee(name);
                              setSearch(name);
                            }}
                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-left hover:bg-accent focus:bg-accent focus:outline-none transition-colors"
                          >
                            <UserRound className="w-4 h-4 text-muted-foreground" />
                            {name}
                          </button>
                        ))
                      ) : (
                        <div className="px-3 py-2 text-sm text-muted-foreground">
                          No match found
                        </div>
                      )}
                    </motion.div>
                  )}
                </div>

                {/* Selected indicator */}
                {selectedEmployee && (
                  <motion.p
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="inline-flex items-center gap-1.5 mt-3 px-2.5 py-1 rounded-full bg-slot-available-bg text-xs"
                  >
                    <Check className="w-3.5 h-3.5 text-slot-available" />
                    <span className="text-muted-foreground">Selected:</span>
                    <span className="font-medium text-foreground">{selectedEmployee}</span>
                  </motion.p>
                )}
              </div>

              {/* Existing warning */}
              {hasExisting && (
                <div className="mb-4 p-3 rounded-lg bg-slot-warning-bg border border-slot-warning/30 text-sm text-slot-warning">
                  You already have a pending or approved request for this shift.
                </div>
              )}

              {/* SLOT GRID */}
              {slotsVisible ? (
                <div className="mb-5">
                  <label className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground mb-3">
                    <Clock className="w-4 h-4" />
                    Available Slots
                  </label>

                  <SlotGrid
                    onSelect={(range) => setSelectedSlot(range)}
                    disabled={!selectedEmployee || !!hasExisting}
                  />
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mb-5 flex flex-col items-center justify-center py-10 px-4 rounded-xl border-2 border-dashed border-muted-foreground/20 bg-muted/30"
                >
                  <EyeOff className="w-8 h-8 text-muted-foreground/50 mb-3" />
                  <p className="font-heading font-semibold text-foreground mb-1">
                    Slots Not Available Yet
                  </p>
                  <p className="text-sm text-muted-foreground text-center">
                    Your supervisor hasn't opened the slots for booking yet. Please wait — they'll appear here automatically.
                  </p>
                </motion.div>
              )}

              {/* SUBMIT */}
              {selectedSlot && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-primary/10 border border-primary/40"
                >
                  <div>
                    <p className="text-sm text-muted-foreground">Selected slot</p>
                    <p className="font-heading font-semibold text-foreground">
                      {selectedSlot}
                    </p>
                  </div>

                  <Button onClick={handleSubmit} className="gap-2 shadow-md transition-transform hover:-translate-y-0.5">
                    <Send className="w-4 h-4" />
                    Submit Request
                  </Button>
                </motion.div>
              )}
            </motion.div>
          </div>

          {/* RIGHT SIDE */}
          <div className="lg:sticky lg:top-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-card rounded-2xl border p-5 shadow-sm"
            >
              <h2 className="font-heading font-semibold text-lg mb-4 flex items-center gap-2">
                <ListChecks className="w-5 h-5 text-primary-ink" />
                Today's Schedule
              </h2>

              <ScheduleView />
            </motion.div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t bg-card/60">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <img src="/betpawa-logo.svg" alt="" className="w-5 h-5" />
            betPawa • Lunch Break Scheduler
          </span>
          <span>Need help? Ask your supervisor.</span>
        </div>
      </footer>
    </div>
  );
}
