import { useEffect, useState } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ChevronLeft, ChevronRight, GraduationCap, Settings, Link as LinkIcon, Save, RefreshCw, CheckCircle2 } from 'lucide-react';

const STORAGE_KEY = 'lunch_training_dismissed_v1';

const STEPS = [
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
];

export function TrainingGuide({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [step, setStep] = useState(0);
  const [dontShow, setDontShow] = useState(false);

  useEffect(() => { if (open) setStep(0); }, [open]);

  const close = () => {
    if (dontShow) localStorage.setItem(STORAGE_KEY, 'true');
    onOpenChange(false);
  };

  const s = STEPS[step];
  const Icon = s.icon;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) close(); else onOpenChange(true); }}>
      <DialogContent className="sm:max-w-lg">
        <div className="space-y-4">
          <div>
            <h2 className="font-heading text-lg font-bold leading-snug">
              How to Fix: Lunch Break Not Showing on Google Sheets
            </h2>
            <p className="text-sm text-muted-foreground">
              Jinsi ya Kurekebisha Lunch Break Kutoonekana kwenye Google Sheets
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {STEPS.map((_, i) => (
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
                <p className="text-xs font-medium text-muted-foreground">Step {step + 1} of {STEPS.length}</p>
                <p className="font-semibold text-foreground">{s.en.title}</p>
              </div>
            </div>
            <p className="text-sm text-foreground/90">{s.en.body}</p>
            <p className="text-sm text-muted-foreground border-t pt-3">
              <span className="font-medium text-foreground/80">{s.sw.title}: </span>{s.sw.body}
            </p>
          </div>

          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <Checkbox checked={dontShow} onCheckedChange={(v) => setDontShow(!!v)} />
              Never show again / Usionyeshe tena
            </label>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={step === 0} onClick={() => setStep(s => s - 1)}>
                <ChevronLeft className="w-4 h-4 mr-1" />Back
              </Button>
              {step < STEPS.length - 1 ? (
                <Button size="sm" onClick={() => setStep(s => s + 1)}>
                  Next<ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              ) : (
                <Button size="sm" onClick={close}>
                  <GraduationCap className="w-4 h-4 mr-1" />Done
                </Button>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function useTrainingGuide() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEY) !== 'true') {
      const t = setTimeout(() => setOpen(true), 700);
      return () => clearTimeout(t);
    }
  }, []);

  return { open, setOpen, start: () => setOpen(true) };
}
