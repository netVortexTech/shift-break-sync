import { useEffect, useState } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  ChevronLeft, ChevronRight, GraduationCap, Settings, Link as LinkIcon, Save, RefreshCw,
  CheckCircle2, LayoutDashboard, ClipboardList, Clock, UsersRound, FileSpreadsheet,
  CalendarCheck, Users, Sparkles, ArrowLeft,
} from 'lucide-react';

const STORAGE_KEY = 'lunch_training_dismissed_v1';

type Step = {
  icon: any;
  en: { title: string; body: string };
  sw: { title: string; body: string };
};

type Guide = {
  id: string;
  icon: any;
  priority?: 1 | 2 | 3;
  en: { title: string; subtitle: string };
  sw: { title: string };
  steps: Step[];
};

const FIX_SHEETS: Guide = {
  id: 'fix-sheets',
  icon: RefreshCw,
  priority: 3,
  en: { title: 'How to Fix: Lunch Break Not Showing on Google Sheets', subtitle: 'The most common issue — solve it in 5 steps' },
  sw: { title: 'Jinsi ya Kurekebisha Lunch Break Kutoonekana kwenye Google Sheets' },
  steps: [
    {
      icon: Settings,
      en: { title: 'Open Settings', body: 'In the Supervisor Dashboard, click the Settings tab (next to Requests and Schedule).' },
      sw: { title: 'Fungua Settings', body: 'Kwenye Supervisor Dashboard, bonyeza tab ya Settings (karibu na Requests na Schedule).' },
    },
    {
      icon: LinkIcon,
      en: { title: 'Check the Google Sheet link', body: 'Under "Google Sheets Sync", confirm the correct spreadsheet link is pasted in the field. If it is wrong or empty, paste the correct link.' },
      sw: { title: 'Hakiki link ya Google Sheet', body: 'Chini ya "Google Sheets Sync", hakikisha link sahihi ya spreadsheet imewekwa. Kama si sahihi au haipo, weka link sahihi.' },
    },
    {
      icon: Save,
      en: { title: 'Click Save', body: 'Press the blue Save button on the right of the link field to store it.' },
      sw: { title: 'Bonyeza Save', body: 'Bonyeza kitufe cha buluu cha Save kilichopo upande wa kulia wa link ili kuhifadhi.' },
    },
    {
      icon: RefreshCw,
      en: { title: 'Re-sync the shift', body: 'At the top right, click "Re-sync {Shift}" (e.g. Re-sync Night Shift). This pushes all approved lunch breaks for that shift to the sheet again.' },
      sw: { title: 'Re-sync shift husika', body: 'Juu kulia, bonyeza "Re-sync {Shift}" (mfano Re-sync Night Shift). Hii inarudisha majina yote yaliyoidhinishwa kwenye Google Sheet.' },
    },
    {
      icon: CheckCircle2,
      en: { title: 'Confirm on the sheet', body: 'Use "Copy Link" in the header to open the sheet and confirm the names appear under the correct shift and date. Night Shift is saved on the next day\'s tab.' },
      sw: { title: 'Thibitisha kwenye Sheet', body: 'Tumia "Copy Link" juu kufungua Google Sheet na uhakikishe majina yanaonekana kwenye shift na tarehe sahihi. Night Shift huhifadhiwa kwenye tarehe ya siku inayofuata.' },
    },
  ],
};

const GUIDES: Guide[] = [
  {
    id: 'quick-start',
    icon: Sparkles,
    priority: 3,
    en: { title: 'Supervisor Quick Start', subtitle: 'Start here — what this dashboard does' },
    sw: { title: 'Mwongozo wa Mwanzo kwa Supervisor' },
    steps: [
      {
        icon: Sparkles,
        en: { title: 'Welcome to the Supervisor Dashboard', body: 'Here you can manage staff requests, switch between shifts, monitor today\'s bookings, control slot capacity, and keep Google Sheets synchronized.' },
        sw: { title: 'Karibu kwenye Supervisor Dashboard', body: 'Hapa unaweza kusimamia maombi ya wafanyakazi, kubadilisha shift, kuona bookings za leo, kudhibiti idadi kwa kila slot, na kuhakikisha Google Sheets ime-update.' },
      },
      {
        icon: LayoutDashboard,
        en: { title: 'The daily routine', body: 'Every day you will: read the numbers at the top, approve requests, confirm the right shift is selected, then check Google Sheets is up to date.' },
        sw: { title: 'Utaratibu wa kila siku', body: 'Kila siku: angalia namba za juu, idhinisha maombi, hakikisha shift sahihi imechaguliwa, kisha hakiki Google Sheets ime-update.' },
      },
    ],
  },
  {
    id: 'dashboard-numbers',
    icon: LayoutDashboard,
    priority: 3,
    en: { title: 'Understanding Your Dashboard', subtitle: 'What the four numbers mean' },
    sw: { title: 'Kuelewa Namba za Dashboard' },
    steps: [
      {
        icon: LayoutDashboard,
        en: { title: 'The four cards', body: 'Pending = requests waiting for your action. Approved = requests you already approved. Total Today = all requests for the day. Active Shift = the shift you are currently managing.' },
        sw: { title: 'Kadi nne', body: 'Pending = maombi yanayosubiri wewe. Approved = maombi uliyoidhinisha. Total Today = maombi yote ya siku. Active Shift = shift unayoisimamia sasa.' },
      },
      {
        icon: Clock,
        en: { title: 'They follow the shift', body: 'These numbers always describe the selected shift and its date — switch shift and they update.' },
        sw: { title: 'Zinafuata shift', body: 'Namba hizi zinahusu shift iliyochaguliwa na tarehe yake — badilisha shift na zitabadilika.' },
      },
    ],
  },
  {
    id: 'approve',
    icon: ClipboardList,
    priority: 3,
    en: { title: 'How to Approve Staff Requests', subtitle: 'The most important daily task' },
    sw: { title: 'Jinsi ya Kuidhinisha Maombi ya Wafanyakazi' },
    steps: [
      {
        icon: ClipboardList,
        en: { title: 'Open the Requests tab', body: 'Click Requests. The badge on the tab shows how many are still pending.' },
        sw: { title: 'Fungua tab ya Requests', body: 'Bonyeza Requests. Namba kwenye tab inaonyesha maombi yanayosubiri.' },
      },
      {
        icon: CheckCircle2,
        en: { title: 'Approve or reject each request', body: 'Review the name and the time slot, then Approve if the slot suits operations, or Reject if it does not. A rejected employee can pick another slot.' },
        sw: { title: 'Idhinisha au kataa', body: 'Angalia jina na muda, kisha Approve kama inafaa, au Reject kama haifai. Aliyekataliwa anaweza kuchagua muda mwingine.' },
      },
      {
        icon: CheckCircle2,
        en: { title: 'Use Approve All when appropriate', body: 'The "Approve All (n)" button approves every pending request for the selected shift at once. Use it only after a quick review.' },
        sw: { title: 'Tumia Approve All', body: 'Kitufe "Approve All (n)" kinaidhinisha maombi yote yanayosubiri kwa shift hiyo kwa mara moja. Tumia baada ya kupitia kwa haraka.' },
      },
      {
        icon: FileSpreadsheet,
        en: { title: 'What happens after approval', body: 'Approved breaks move to the Schedule tab and are pushed to Google Sheets automatically under the correct shift and date.' },
        sw: { title: 'Kinachotokea baada ya kuidhinisha', body: 'Majina yaliyoidhinishwa yanaingia tab ya Schedule na yanatumwa kwenye Google Sheets kwenye shift na tarehe sahihi.' },
      },
    ],
  },
  {
    id: 'shifts',
    icon: Clock,
    priority: 3,
    en: { title: 'How to Switch Shifts', subtitle: 'Night → Morning → Afternoon' },
    sw: { title: 'Jinsi ya Kubadilisha Shift' },
    steps: [
      {
        icon: Clock,
        en: { title: 'Pick the shift you are managing', body: 'Use the Night Shift / Morning Shift / Afternoon Shift buttons at the top left.' },
        sw: { title: 'Chagua shift unayosimamia', body: 'Tumia vitufe vya Night Shift / Morning Shift / Afternoon Shift juu kushoto.' },
      },
      {
        icon: CalendarCheck,
        en: { title: 'The selected shift controls everything', body: 'Requests, Schedule, stats, Approve All and Re-sync all apply only to the selected shift. Night Shift is recorded on the following day\'s sheet.' },
        sw: { title: 'Shift iliyochaguliwa inaongoza kila kitu', body: 'Requests, Schedule, namba, Approve All na Re-sync zote zinahusu shift iliyochaguliwa. Night Shift huhifadhiwa kwenye sheet ya siku inayofuata.' },
      },
    ],
  },
  FIX_SHEETS,
  {
    id: 'resync',
    icon: RefreshCw,
    priority: 2,
    en: { title: 'How to Re-sync Google Sheets', subtitle: 'When data looks missing or outdated' },
    sw: { title: 'Jinsi ya Kufanya Re-sync ya Google Sheets' },
    steps: [
      {
        icon: RefreshCw,
        en: { title: 'Select the shift, then Re-sync', body: 'Choose the shift at the top, then click "Re-sync {Shift}". It re-sends every approved break for that shift to the sheet.' },
        sw: { title: 'Chagua shift, kisha Re-sync', body: 'Chagua shift juu, kisha bonyeza "Re-sync {Shift}". Inarudisha majina yote yaliyoidhinishwa kwenye sheet.' },
      },
      {
        icon: CheckCircle2,
        en: { title: 'Safe to press anytime', body: 'Re-syncing never creates duplicates — it rewrites the shift block. Use it whenever the sheet looks incomplete or outdated.' },
        sw: { title: 'Ni salama kubonyeza', body: 'Kama taarifa hazijaonekana au hazija-update kwenye Google Sheets, bonyeza Re-sync Shift. Haitengenezi majina mawili.' },
      },
    ],
  },
  {
    id: 'capacity',
    icon: UsersRound,
    priority: 2,
    en: { title: 'How to Change Slot Capacity', subtitle: 'People allowed per 30-minute slot' },
    sw: { title: 'Jinsi ya Kubadilisha Idadi kwa Kila Slot' },
    steps: [
      {
        icon: Settings,
        en: { title: 'Go to Settings → Slot Capacity', body: 'Open the Settings tab and find the Slot Capacity card listing Night, Morning and Afternoon.' },
        sw: { title: 'Nenda Settings → Slot Capacity', body: 'Fungua tab ya Settings na utaona kadi ya Slot Capacity ikiwa na Night, Morning na Afternoon.' },
      },
      {
        icon: UsersRound,
        en: { title: 'Use + / − to set the number', body: 'The number is the maximum people allowed in one 30-minute slot for that shift (1–10).' },
        sw: { title: 'Tumia + / − kuweka namba', body: 'Namba ni kiwango cha juu cha watu wanaoruhusiwa kwenye slot moja ya dakika 30 kwa shift hiyo (1–10).' },
      },
      {
        icon: CheckCircle2,
        en: { title: 'Important', body: 'Changing capacity affects new bookings only. Existing approved bookings stay, even if a slot is now over the new limit.' },
        sw: { title: 'Muhimu', body: 'Kubadilisha idadi kunahusu bookings mpya tu. Zilizoidhinishwa awali zinabaki kama zilivyo.' },
      },
    ],
  },
  {
    id: 'connect-sheets',
    icon: FileSpreadsheet,
    priority: 1,
    en: { title: 'How to Connect Google Sheets', subtitle: 'One-time setup' },
    sw: { title: 'Jinsi ya Kuunganisha Google Sheets' },
    steps: [
      {
        icon: LinkIcon,
        en: { title: 'Paste the sheet link', body: 'In Settings → Google Sheets Sync, paste the Google Sheet link (or its ID) into the field.' },
        sw: { title: 'Weka link ya sheet', body: 'Kwenye Settings → Google Sheets Sync, weka link ya Google Sheet (au ID yake).' },
      },
      {
        icon: Save,
        en: { title: 'Click Save', body: 'Press Save to store it. All future syncs use this sheet.' },
        sw: { title: 'Bonyeza Save', body: 'Bonyeza Save kuhifadhi. Sync zote zijazo zitatumia sheet hii.' },
      },
      {
        icon: Users,
        en: { title: 'Share the sheet', body: 'The sheet must be shared with the service account with edit access, otherwise syncing fails.' },
        sw: { title: 'Shea sheet', body: 'Sheet inatakiwa kushirikishwa na service account kwa ruhusa ya kuhariri, la sivyo sync haitafanya kazi.' },
      },
      {
        icon: RefreshCw,
        en: { title: 'Regenerate Sheet if needed', body: 'Use "Regenerate Sheet" to rebuild the tabs, headings and colours when the layout looks broken.' },
        sw: { title: 'Regenerate Sheet ikiwa lazima', body: 'Tumia "Regenerate Sheet" kurudisha tabs, vichwa na rangi kama muundo umeharibika.' },
      },
    ],
  },
  {
    id: 'schedule',
    icon: CalendarCheck,
    en: { title: 'How to Check the Schedule', subtitle: 'Optional guide' },
    sw: { title: 'Jinsi ya Kuangalia Schedule' },
    steps: [
      {
        icon: CalendarCheck,
        en: { title: 'Open the Schedule tab', body: 'The Schedule tab shows today\'s confirmed lunch breaks for the selected shift, grouped by time slot.' },
        sw: { title: 'Fungua tab ya Schedule', body: 'Tab ya Schedule inaonyesha lunch breaks zilizothibitishwa kwa shift iliyochaguliwa, kwa kila muda.' },
      },
      {
        icon: Users,
        en: { title: 'Free a slot when needed', body: 'As a supervisor you can remove a person from a slot. The slot becomes free again and the employee can choose another time.' },
        sw: { title: 'Fungua slot inapohitajika', body: 'Kama supervisor unaweza kumtoa mtu kwenye slot. Slot inakuwa huru na mfanyakazi anaweza kuchagua muda mwingine.' },
      },
    ],
  },
  {
    id: 'team',
    icon: Users,
    en: { title: 'How to Manage the Team', subtitle: 'Optional guide' },
    sw: { title: 'Jinsi ya Kusimamia Team' },
    steps: [
      {
        icon: Users,
        en: { title: 'Supervisors', body: 'In the Team tab you can approve or revoke supervisor access, and see who is online or offline.' },
        sw: { title: 'Wasimamizi', body: 'Kwenye tab ya Team unaweza kuidhinisha au kufuta ruhusa za supervisor, na kuona yupo online au offline.' },
      },
      {
        icon: Users,
        en: { title: 'Employees', body: 'Add or remove employees from the roster. Only people on the roster appear in the employee booking page.' },
        sw: { title: 'Wafanyakazi', body: 'Ongeza au ondoa wafanyakazi kwenye roster. Waliopo kwenye roster tu wanaonekana kwenye ukurasa wa kuchagua muda.' },
      },
    ],
  },
  {
    id: 'copy-link',
    icon: LinkIcon,
    en: { title: 'How to Share the Dashboard Link', subtitle: 'Optional guide' },
    sw: { title: 'Jinsi ya Kushea Link' },
    steps: [
      {
        icon: LinkIcon,
        en: { title: 'Copy Link', body: 'The "Copy Link" button in the header copies the Google Sheet link to your clipboard so you can open or share it quickly.' },
        sw: { title: 'Copy Link', body: 'Kitufe cha "Copy Link" juu kinakopi link ya Google Sheet ili uifungue au uishee haraka.' },
      },
    ],
  },
];

function StepViewer({
  guide,
  onDone,
  onBack,
  footer,
}: {
  guide: Guide;
  onDone: () => void;
  onBack?: () => void;
  footer?: React.ReactNode;
}) {
  const [step, setStep] = useState(0);
  useEffect(() => { setStep(0); }, [guide.id]);

  const s = guide.steps[step];
  const Icon = s.icon;

  return (
    <div className="space-y-4">
      <div>
        {onBack && (
          <button onClick={onBack} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 mb-2">
            <ArrowLeft className="w-3.5 h-3.5" />All guides
          </button>
        )}
        <h2 className="font-heading text-lg font-bold leading-snug">{guide.en.title}</h2>
        <p className="text-sm text-muted-foreground">{guide.sw.title}</p>
      </div>

      <div className="flex items-center gap-1.5">
        {guide.steps.map((_, i) => (
          <button
            key={i}
            onClick={() => setStep(i)}
            className={`h-1.5 flex-1 rounded-full transition-colors ${i <= step ? 'bg-primary' : 'bg-muted'}`}
            aria-label={`Step ${i + 1}`}
          />
        ))}
      </div>

      <div className="rounded-xl border bg-card p-4 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Step {step + 1} of {guide.steps.length}</p>
            <p className="font-semibold text-foreground">{s.en.title}</p>
          </div>
        </div>
        <p className="text-sm text-foreground/90">{s.en.body}</p>
        <p className="text-sm text-muted-foreground border-t pt-3">
          <span className="font-medium text-foreground/80">{s.sw.title}: </span>{s.sw.body}
        </p>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">{footer}</div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" disabled={step === 0} onClick={() => setStep(v => v - 1)}>
            <ChevronLeft className="w-4 h-4 mr-1" />Back
          </Button>
          {step < guide.steps.length - 1 ? (
            <Button size="sm" onClick={() => setStep(v => v + 1)}>
              Next<ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          ) : (
            <Button size="sm" onClick={onDone}>
              <GraduationCap className="w-4 h-4 mr-1" />Done
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Login pop-up: only the Google Sheets fix guide. */
export function TrainingGuide({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [dontShow, setDontShow] = useState(false);

  const close = () => {
    if (dontShow) localStorage.setItem(STORAGE_KEY, 'true');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) close(); else onOpenChange(true); }}>
      <DialogContent className="sm:max-w-lg">
        <StepViewer
          guide={FIX_SHEETS}
          onDone={close}
          footer={
            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <Checkbox checked={dontShow} onCheckedChange={(v) => setDontShow(!!v)} />
              Never show again / Usionyeshe tena
            </label>
          }
        />
      </DialogContent>
    </Dialog>
  );
}

/** Start Tour: menu of all guides. */
export function TourDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  useEffect(() => { if (open) setActiveId(null); }, [open]);

  const active = GUIDES.find(g => g.id === activeId) || null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        {active ? (
          <StepViewer guide={active} onDone={() => onOpenChange(false)} onBack={() => setActiveId(null)} />
        ) : (
          <div className="space-y-4">
            <div>
              <h2 className="font-heading text-lg font-bold leading-snug">Supervisor Training</h2>
              <p className="text-sm text-muted-foreground">
                Mafunzo kwa Supervisor — chagua mwongozo unaotaka
              </p>
            </div>
            <div className="space-y-2">
              {GUIDES.map(g => {
                const Icon = g.icon;
                return (
                  <button
                    key={g.id}
                    onClick={() => setActiveId(g.id)}
                    className="w-full text-left flex items-center gap-3 rounded-xl border bg-card p-3 hover:bg-muted/60 transition-colors"
                  >
                    <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold leading-snug">{g.en.title}</p>
                      <p className="text-xs text-muted-foreground truncate">{g.en.subtitle}</p>
                    </div>
                    {g.priority === 3 && (
                      <span className="text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded-full shrink-0">
                        KEY
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function useTrainingGuide() {
  const [open, setOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEY) !== 'true') {
      const t = setTimeout(() => setOpen(true), 700);
      return () => clearTimeout(t);
    }
  }, []);

  return { open, setOpen, tourOpen, setTourOpen, start: () => setTourOpen(true) };
}
