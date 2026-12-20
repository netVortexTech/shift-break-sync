import { useApp, SheetSyncError } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { ShiftSelector } from '@/components/ShiftSelector';
import { PendingRequests } from '@/components/PendingRequests';
import { ScheduleView } from '@/components/ScheduleView';
import { EmployeeManager } from '@/components/EmployeeManager';
import { AdminManager } from '@/components/AdminManager';
import { WelcomeParticles } from '@/components/WelcomeParticles';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { MadeBy } from '@/components/MadeBy';
import { Skeleton } from '@/components/ui/skeleton';
import { SHIFTS, getShiftDate } from '@/lib/shifts';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'framer-motion';
import {
  RotateCcw, ClipboardList, CalendarCheck, Link as LinkIcon, FileSpreadsheet, LogOut, CheckCheck, Users, Eye, EyeOff,
  Home, ShieldCheck, RefreshCw, UsersRound, Minus, Plus, GraduationCap, Settings, Menu, Hourglass, CircleCheck,
  ListChecks, Sun, Moon, Sunset, Clock, ChevronRight, AlertCircle, Save,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ShiftName } from '@/types/lunch';
import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { TourDialog, useTrainingGuide } from '@/components/TrainingGuide';

type Section = 'requests' | 'schedule' | 'settings' | 'team';

const SECTIONS: { id: Section; label: string; description: string; icon: LucideIcon }[] = [
  { id: 'requests', label: 'Requests', description: 'Review and approve lunch requests', icon: ClipboardList },
  { id: 'schedule', label: 'Schedule', description: "Today's confirmed lunch breaks", icon: CalendarCheck },
  { id: 'settings', label: 'Settings', description: 'Slot capacity and Google Sheets sync', icon: Settings },
  { id: 'team', label: 'Team', description: 'Supervisors and employees', icon: Users },
];

const SHIFT_ICONS: Partial<Record<ShiftName, LucideIcon>> = { night: Moon, morning: Sun, afternoon: Sunset };

function sectionFromHash(hash: string): Section {
  const id = hash.replace('#', '');
  return SECTIONS.some(s => s.id === id) ? (id as Section) : 'requests';
}

type SidebarProps = {
  idPrefix: string;
  section: Section;
  pendingCount: number;
  onSelect: (s: Section) => void;
  onStartTour: () => void;
  onSignOut: () => void;
};

function SidebarContent({ idPrefix, section, pendingCount, onSelect, onStartTour, onSignOut }: SidebarProps) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 py-5 border-b border-header-foreground/10">
        <img src="/betpawa-logo.svg" alt="betPawa" className="w-11 h-11 shrink-0" />
        <div className="min-w-0">
          <p className="font-heading font-bold leading-tight">Supervisor</p>
          <p className="text-xs text-header-foreground/60">Lunch Break Scheduler</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Dashboard sections">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-header-foreground/40">Manage</p>
        {SECTIONS.map(s => {
          const Icon = s.icon;
          const active = s.id === section;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelect(s.id)}
              aria-current={active ? 'page' : undefined}
              className={`group relative w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                active ? 'text-primary-foreground' : 'text-header-foreground/75 hover:text-header-foreground hover:bg-header-foreground/5'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={`${idPrefix}-active-section`}
                  className="absolute inset-0 rounded-xl bg-primary shadow-[0_0_0_1px_hsl(var(--primary)/0.4),0_8px_20px_-8px_hsl(var(--primary)/0.6)]"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              <Icon className="relative w-4 h-4 shrink-0 transition-transform group-hover:scale-110" />
              <span className="relative flex-1 text-left">{s.label}</span>
              {s.id === 'requests' && pendingCount > 0 && (
                <span
                  className={`relative min-w-[1.25rem] h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center ${
                    active ? 'bg-header text-header-foreground' : 'bg-primary text-primary-foreground'
                  }`}
                >
                  {pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-3 py-4 space-y-1 border-t border-header-foreground/10">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-header-foreground/40">Quick actions</p>
        <button
          type="button"
          onClick={onStartTour}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-header-foreground/75 hover:text-header-foreground hover:bg-header-foreground/5 transition-colors"
        >
          <GraduationCap className="w-4 h-4" />
          Start Tour
        </button>
        <Link
          to="/"
          className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-header-foreground/75 hover:text-header-foreground hover:bg-header-foreground/5 transition-colors"
        >
          <Home className="w-4 h-4" />
          Employee Page
        </Link>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-header-foreground/75 hover:text-header-foreground hover:bg-destructive/80 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
        <MadeBy tone="dark" className="px-3 pt-3" />
      </div>
    </div>
  );
}

export default function AdminPage() {
  const { activeShift, resetSchedule, requests, spreadsheetId, setSpreadsheetId, bulkApprove, slotsVisible, setSlotsVisible, regenerateSheet, maxPerSlot, setMaxPerSlot, resyncShift, ready } = useApp();
  const { signOut } = useAuth();
  const training = useTrainingGuide();
  const [sheetInput, setSheetInput] = useState(spreadsheetId);
  const [regenerating, setRegenerating] = useState(false);
  const [resyncing, setResyncing] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  // The section lives in the URL hash, so the phone/browser Back button moves between sections.
  const section = sectionFromHash(location.hash);
  const [menuOpen, setMenuOpen] = useState(false);
  const [approving, setApproving] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [savingSheet, setSavingSheet] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [capacityBusy, setCapacityBusy] = useState<ShiftName | null>(null);
  const [togglingSlots, setTogglingSlots] = useState(false);

  useEffect(() => { setSheetInput(spreadsheetId); }, [spreadsheetId]);
  const shiftDate = getShiftDate(activeShift);

  const todayRequests = requests.filter(r => r.date === shiftDate && r.shift === activeShift);
  const pendingCount = todayRequests.filter(r => r.status === 'pending').length;
  const approvedCount = todayRequests.filter(r => r.status === 'approved').length;
  const current = SECTIONS.find(s => s.id === section) ?? SECTIONS[0];
  const CurrentIcon = current.icon;

  useEffect(() => {
    document.title = `${current.label} · Supervisor Dashboard`;
  }, [current.label]);

  const selectSection = (next: Section) => {
    setMenuOpen(false);
    if (next !== section) navigate({ hash: `#${next}` });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startTour = () => {
    setMenuOpen(false);
    training.start();
  };

  const confirmReset = async () => {
    try {
      await resetSchedule();
      toast.success("Schedule reset. Today's requests were cleared.");
    } catch (e) {
      toast.error("Couldn't reset the schedule. Check your connection and try again.");
      throw e;
    }
  };

  const handleBulkApprove = async () => {
    if (approving) return;
    if (pendingCount === 0) {
      toast.info('No pending requests to approve');
      return;
    }
    const count = pendingCount;
    setApproving(true);
    try {
      await bulkApprove();
      toast.success(`Approved ${count} request${count > 1 ? 's' : ''}`);
    } catch (e) {
      if (e instanceof SheetSyncError) {
        toast.warning(`Approved ${count} request${count > 1 ? 's' : ''}, but Google Sheets didn't update. Use Re-sync to try again.`);
      } else {
        toast.error("Couldn't approve the requests. Check your connection and try again.");
      }
    } finally {
      setApproving(false);
    }
  };

  const toggleSlots = async (checked: boolean) => {
    if (togglingSlots) return;
    setTogglingSlots(true);
    try {
      await setSlotsVisible(checked);
      toast.success(checked ? 'Slots are now visible to employees' : 'Slots are now hidden from employees');
    } catch {
      toast.error("Couldn't update slot visibility. Try again.");
    } finally {
      setTogglingSlots(false);
    }
  };

  const saveSheet = async () => {
    if (savingSheet) return;
    const value = sheetInput.trim();
    if (!value) {
      setSheetError('Paste the Google Sheet link or its ID.');
      return;
    }
    const looksValid = /\/spreadsheets\/d\/[a-zA-Z0-9-_]+/.test(value) || /^[a-zA-Z0-9-_]{20,}$/.test(value);
    if (!looksValid) {
      setSheetError("That doesn't look like a Google Sheet link or ID. Copy the full link from the sheet's address bar.");
      return;
    }
    setSheetError(null);
    setSavingSheet(true);
    try {
      await setSpreadsheetId(value);
      toast.success('Google Sheet saved. New approvals will sync to it.');
    } catch {
      toast.error("Couldn't save the sheet. Check your connection and try again.");
    } finally {
      setSavingSheet(false);
    }
  };

  const handleCopyLink = async () => {
    const url = 'https://docs.google.com/spreadsheets/d/1yeg0Kj4c_GfVFW7LIA6VM9t2D1GEPzVZRGEhPC7Nnjs/';
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Google Sheets link copied to clipboard!');
    } catch {
      toast.error("Couldn't copy automatically. Open the sheet from Settings → Google Sheets Sync.");
    }
  };

  const stats = [
    { label: 'Pending', value: pendingCount, icon: Hourglass, tone: 'text-slot-pending', iconBg: 'bg-slot-pending-bg' },
    { label: 'Approved', value: approvedCount, icon: CircleCheck, tone: 'text-slot-available', iconBg: 'bg-slot-available-bg' },
    { label: 'Total Today', value: todayRequests.length, icon: ListChecks, tone: 'text-foreground', iconBg: 'bg-muted' },
    { label: 'Active Shift', value: SHIFTS[activeShift].label, icon: SHIFT_ICONS[activeShift as ShiftName] ?? Clock, tone: 'text-primary-ink', iconBg: 'bg-primary/15' },
  ];

  const todayLabel = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

  return (
    <div className="min-h-screen bg-background lg:flex">
      <WelcomeParticles area="admin" />
      <TourDialog open={training.tourOpen} onOpenChange={training.setTourOpen} />
      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset today's schedule?"
        description="This deletes every request for today's shifts and tonight's night shift, including approved breaks. This can't be undone."
        confirmLabel="Reset schedule"
        onConfirm={confirmReset}
      />

      {/* Sidebar — desktop */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0 bg-header text-header-foreground border-r-4 border-primary">
        <SidebarContent
          idPrefix="desktop"
          section={section}
          pendingCount={pendingCount}
          onSelect={selectSection}
          onStartTour={startTour}
          onSignOut={() => signOut()}
        />
      </aside>

      {/* Sidebar — mobile drawer */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-72 p-0 bg-header text-header-foreground border-r-4 border-primary">
          <SheetTitle className="sr-only">Dashboard navigation</SheetTitle>
          <SidebarContent
            idPrefix="mobile"
            section={section}
            pendingCount={pendingCount}
            onSelect={selectSection}
            onStartTour={startTour}
            onSignOut={() => signOut()}
          />
        </SheetContent>
      </Sheet>

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-md border-b">
          <div className="px-4 lg:px-8 h-16 flex items-center gap-3">
            <Button variant="ghost" size="icon" className="lg:hidden -ml-2" onClick={() => setMenuOpen(true)} aria-label="Open menu">
              <Menu className="w-5 h-5" />
            </Button>
            <img src="/betpawa-logo.svg" alt="betPawa" className="w-9 h-9 shrink-0 lg:hidden" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="hidden sm:inline">Supervisor Dashboard</span>
                <ChevronRight className="hidden sm:block w-3 h-3" />
                <span className="font-medium text-foreground">{current.label}</span>
              </div>
              <p className="text-xs text-muted-foreground truncate">
                {SHIFTS[activeShift].label} • {todayLabel}
              </p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={handleCopyLink}>
                <LinkIcon className="w-4 h-4" />
                <span className="hidden sm:inline">Copy Link</span>
              </Button>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl px-4 lg:px-8 pt-6 pb-28 lg:pb-6 space-y-6">
          {/* Page title */}
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-header text-primary flex items-center justify-center shadow-sm">
              <CurrentIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-bold leading-tight">{current.label}</h1>
              <p className="text-sm text-muted-foreground">{current.description}</p>
            </div>
          </div>

          {/* Controls Bar */}
          <div className="flex items-center justify-between flex-wrap gap-3 rounded-2xl border bg-card p-3 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full sm:w-auto">
              <ShiftSelector />
              <div className="flex items-center gap-2 bg-background border rounded-lg px-3 py-2">
                {slotsVisible ? <Eye className="w-4 h-4 text-slot-available" /> : <EyeOff className="w-4 h-4 text-muted-foreground" />}
                <span className="text-xs font-medium">Slots</span>
                <Switch
                  checked={slotsVisible}
                  disabled={togglingSlots || !ready}
                  onCheckedChange={toggleSlots}
                  aria-label="Show slots to employees"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 w-full sm:flex sm:flex-wrap sm:w-auto">
              <Button size="sm" onClick={handleBulkApprove} loading={approving} disabled={pendingCount === 0} className="col-span-2 h-10 sm:h-9 gap-1.5">
                {!approving && <CheckCheck className="w-4 h-4" />}
                {approving ? 'Approving…' : `Approve All (${pendingCount})`}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={resyncing}
                className="h-10 sm:h-9 gap-1.5"
                onClick={async () => {
                  setResyncing(true);
                  try {
                    const n = await resyncShift(activeShift);
                    toast.success(n > 0 ? `Re-synced ${n} name${n > 1 ? 's' : ''} to ${SHIFTS[activeShift].label}` : 'Nothing to re-sync');
                  } catch (e: any) {
                    toast.error(e?.message || 'Failed to re-sync');
                  } finally {
                    setResyncing(false);
                  }
                }}
              >
                <RefreshCw className={`w-4 h-4 ${resyncing ? 'animate-spin' : ''}`} />
                {resyncing ? 'Re-syncing…' : (
                  <>
                    <span className="sm:hidden">Re-sync</span>
                    <span className="hidden sm:inline">{`Re-sync ${SHIFTS[activeShift].label}`}</span>
                  </>
                )}
              </Button>
              <Button variant="destructive" size="sm" onClick={() => setResetOpen(true)} className="h-10 sm:h-9 gap-1.5">
                <RotateCcw className="w-4 h-4" />
                Reset
              </Button>
            </div>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            {stats.map((stat, i) => {
              const Icon = stat.icon;
              return (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card className="h-full shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
                    <CardContent className="p-4 flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${stat.iconBg}`}>
                        <Icon className={`w-5 h-5 ${stat.tone}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">{stat.label}</p>
                        {ready ? (
                          <p className={`font-heading font-bold text-xl truncate ${stat.tone}`}>{stat.value}</p>
                        ) : (
                          <Skeleton className="h-6 w-12 mt-1" />
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {/* Section content */}
          <AnimatePresence mode="wait">
            <motion.div
              key={section}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="space-y-4"
            >
              {section === 'requests' && (
                <Card className="shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <ClipboardList className="w-5 h-5 text-slot-pending" />
                      Pending Requests
                    </CardTitle>
                    <CardDescription>Review and approve employee lunch requests</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <PendingRequests />
                  </CardContent>
                </Card>
              )}

              {section === 'schedule' && (
                <Card className="shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <CalendarCheck className="w-5 h-5 text-slot-available" />
                      Approved Schedule
                    </CardTitle>
                    <CardDescription>Today's confirmed lunch schedule</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ScheduleView allowDelete />
                  </CardContent>
                </Card>
              )}

              {section === 'settings' && (
                <div className="grid gap-4 xl:grid-cols-2 items-start">
                  <Card className="shadow-sm">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <UsersRound className="w-5 h-5 text-primary-ink" />
                        Slot Capacity
                      </CardTitle>
                      <CardDescription>
                        Maximum people allowed per 30-minute slot for each shift (1–10). Applies to new bookings; existing approved entries are kept.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {(['night', 'morning', 'afternoon'] as ShiftName[]).map(shift => {
                        const value = maxPerSlot[shift];
                        const ShiftIcon = SHIFT_ICONS[shift] ?? Clock;
                        const busy = capacityBusy === shift;
                        const update = async (next: number) => {
                          const clamped = Math.min(10, Math.max(1, next));
                          if (clamped === value || capacityBusy) return;
                          setCapacityBusy(shift);
                          try {
                            await setMaxPerSlot(shift, clamped);
                            toast.success(`${SHIFTS[shift].label}: ${clamped} per slot`);
                          } catch {
                            toast.error("Couldn't update capacity. Check your connection and try again.");
                          } finally {
                            setCapacityBusy(null);
                          }
                        };
                        return (
                          <div key={shift} className="flex items-center justify-between gap-3 p-3 rounded-lg border bg-background transition-colors hover:border-primary/50">
                            <span className="text-sm font-medium flex items-center gap-2">
                              <ShiftIcon className="w-4 h-4 text-muted-foreground" />
                              {SHIFTS[shift].label}
                            </span>
                            <div className="flex items-center gap-2">
                              <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => update(value - 1)} disabled={value <= 1 || busy} aria-label={`Decrease ${SHIFTS[shift].label} capacity`}>
                                <Minus className="w-3.5 h-3.5" />
                              </Button>
                              <Input
                                type="number"
                                min={1}
                                max={10}
                                value={value}
                                onChange={e => update(parseInt(e.target.value, 10) || 1)}
                                className="w-16 h-8 text-center text-sm"
                              />
                              <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => update(value + 1)} disabled={value >= 10 || busy} aria-label={`Increase ${SHIFTS[shift].label} capacity`}>
                                <Plus className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </CardContent>
                  </Card>

                  <Card className="shadow-sm">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <FileSpreadsheet className="w-5 h-5 text-primary-ink" />
                        Google Sheets Sync
                      </CardTitle>
                      <CardDescription>
                        Paste the Google Sheet link (or its ID) to auto-sync approved requests. The sheet must be shared with the service account.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div>
                        <div className="flex gap-2">
                          <Input
                            placeholder="Google Sheet link or ID"
                            value={sheetInput}
                            onChange={e => { setSheetInput(e.target.value); if (sheetError) setSheetError(null); }}
                            onKeyDown={e => e.key === 'Enter' && saveSheet()}
                            aria-invalid={!!sheetError}
                            aria-describedby={sheetError ? 'sheet-error' : undefined}
                            className={`text-sm ${sheetError ? 'border-destructive focus-visible:ring-destructive' : ''}`}
                          />
                          <Button size="sm" className="h-10 gap-1.5" loading={savingSheet} onClick={saveSheet}>
                            {!savingSheet && <Save className="w-4 h-4" />}
                            {savingSheet ? 'Saving…' : 'Save'}
                          </Button>
                        </div>
                        {sheetError && (
                          <p id="sheet-error" className="mt-1.5 text-xs text-destructive flex items-start gap-1">
                            <AlertCircle className="w-3.5 h-3.5 mt-px shrink-0" />
                            {sheetError}
                          </p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!spreadsheetId || regenerating}
                        className="gap-1.5"
                        onClick={async () => {
                          setRegenerating(true);
                          try {
                            await regenerateSheet();
                            toast.success('Google Sheet regenerated successfully!');
                          } catch (e: any) {
                            toast.error(e?.message || 'Failed to regenerate sheet');
                          } finally {
                            setRegenerating(false);
                          }
                        }}
                      >
                        <RefreshCw className={`w-4 h-4 ${regenerating ? 'animate-spin' : ''}`} />
                        {regenerating ? 'Regenerating…' : 'Regenerate Sheet'}
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              )}

              {section === 'team' && (
                <>
                  <Card className="shadow-sm">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <ShieldCheck className="w-5 h-5 text-primary-ink" />
                        Manage Supervisors
                      </CardTitle>
                      <CardDescription>Approve or revoke admin access for registered users</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <AdminManager />
                    </CardContent>
                  </Card>

                  <Card className="shadow-sm">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Users className="w-5 h-5 text-primary-ink" />
                        Manage Employees
                      </CardTitle>
                      <CardDescription>Add or remove employees from the scheduling system</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <EmployeeManager />
                    </CardContent>
                  </Card>
                </>
              )}
            </motion.div>
          </AnimatePresence>

          <MadeBy className="lg:hidden pt-2" />
        </main>

        {/* Bottom navigation — phones and tablets */}
        <nav
          className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-header text-header-foreground border-t-4 border-primary pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.4)]"
          aria-label="Dashboard sections"
        >
          <div className="grid grid-cols-4">
            {SECTIONS.map(s => {
              const Icon = s.icon;
              const active = s.id === section;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => selectSection(s.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-1 py-2 min-h-[56px] text-[11px] font-medium transition-colors active:scale-95 ${
                    active ? 'text-primary' : 'text-header-foreground/70 hover:text-header-foreground'
                  }`}
                >
                  <span className="relative flex items-center justify-center w-12 h-7 rounded-full">
                    {active && (
                      <motion.span
                        layoutId="bottom-nav-active"
                        className="absolute inset-0 rounded-full bg-primary/20"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    )}
                    <Icon className="relative w-5 h-5" />
                    {s.id === 'requests' && pendingCount > 0 && (
                      <span className="absolute -top-1 right-0.5 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                        {pendingCount}
                      </span>
                    )}
                  </span>
                  {s.label}
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
