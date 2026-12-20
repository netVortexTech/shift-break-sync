import { useState, useRef } from 'react';
import { useApp } from '@/context/AppContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Check, X, Upload, Download, Search, AlertCircle, Users } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { downloadXlsx, readNamesFromFile } from '@/lib/excel';

const exists = (list: string[], name: string, except?: string) =>
  list.some(n => n !== except && n.toLowerCase() === name.toLowerCase());

function validateName(list: string[], value: string, except?: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return 'Enter the employee’s name.';
  if (trimmed.length < 2) return 'Names need at least 2 characters.';
  if (exists(list, trimmed, except)) return `${trimmed} is already on the list.`;
  return null;
}

export function EmployeeManager() {
  const { employees, addEmployee, updateEmployee, deleteEmployee, ready } = useApp();
  const [newName, setNewName] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [upload, setUpload] = useState<{ done: number; total: number } | null>(null);
  const [filter, setFilter] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const busy = adding || saving || !!upload;
  const visible = employees.filter(n => n.toLowerCase().includes(filter.trim().toLowerCase()));

  const handleAdd = async () => {
    if (busy) return;
    const error = validateName(employees, newName);
    setAddError(error);
    if (error) return;
    const trimmed = newName.trim();
    setAdding(true);
    try {
      await addEmployee(trimmed);
      setNewName('');
      toast.success(`Added ${trimmed}`);
    } catch {
      toast.error(`Couldn't add ${trimmed}. Check your connection and try again.`);
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (name: string) => {
    setEditingName(name);
    setEditValue(name);
    setEditError(null);
  };

  const handleUpdate = async (oldName: string) => {
    if (saving) return;
    const trimmed = editValue.trim();
    if (trimmed === oldName) {
      setEditingName(null);
      return;
    }
    const error = validateName(employees, editValue, oldName);
    setEditError(error);
    if (error) return;
    setSaving(true);
    try {
      await updateEmployee(oldName, trimmed);
      setEditingName(null);
      toast.success(`Renamed ${oldName} to ${trimmed}`);
    } catch {
      toast.error(`Couldn't rename ${oldName}. Check your connection and try again.`);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteEmployee(toDelete);
      toast.success(`Removed ${toDelete}`);
    } catch (e) {
      toast.error(`Couldn't remove ${toDelete}. Check your connection and try again.`);
      throw e;
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || busy) return;
    let names: string[];
    try {
      const seen = new Set(employees.map(n => n.toLowerCase()));
      names = (await readNamesFromFile(file))
        .map(n => n.trim())
        .filter(n => {
          const key = n.toLowerCase();
          if (!n || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
    } catch {
      toast.error('Could not read that file. Use Excel or CSV with names in the first column.');
      return;
    }
    if (names.length === 0) {
      toast.info('No new names found in that file.');
      return;
    }

    setUpload({ done: 0, total: names.length });
    let failed = 0;
    for (let i = 0; i < names.length; i++) {
      try {
        await addEmployee(names[i]);
      } catch {
        failed++;
      }
      setUpload({ done: i + 1, total: names.length });
    }
    setUpload(null);

    const added = names.length - failed;
    if (failed === 0) toast.success(`Added ${added} employee${added === 1 ? '' : 's'}`);
    else if (added > 0) toast.warning(`Added ${added}, but ${failed} couldn't be saved. Try uploading the file again.`);
    else toast.error("Couldn't add any names. Check your connection and try again.");
  };

  const handleDownload = () => {
    if (employees.length === 0) { toast.info('No employees to download yet.'); return; }
    downloadXlsx('employees.xlsx', 'Employees', employees.map(n => ({ Name: n })));
    toast.success('Employee list downloaded');
  };

  return (
    <div>
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={open => { if (!open) setToDelete(null); }}
        title="Remove this employee?"
        description={toDelete ? `${toDelete} will no longer appear in the name list on the booking page. Existing bookings are kept.` : ''}
        confirmLabel="Remove"
        onConfirm={confirmDelete}
      />

      {/* Add */}
      <div className="mb-3">
        <div className="flex gap-2">
          <Input
            placeholder="New employee name"
            value={newName}
            onChange={e => { setNewName(e.target.value); if (addError) setAddError(null); }}
            onKeyDown={e => e.key === 'Enter' && handleAdd()}
            aria-invalid={!!addError}
            aria-describedby={addError ? 'add-employee-error' : undefined}
            className={`text-sm ${addError ? 'border-destructive focus-visible:ring-destructive' : ''}`}
            disabled={!!upload}
          />
          <Button size="sm" onClick={handleAdd} loading={adding} disabled={!!upload} className="gap-1 shrink-0 h-10">
            {!adding && <Plus className="w-4 h-4" />}
            {adding ? 'Adding…' : 'Add'}
          </Button>
        </div>
        {addError && (
          <p id="add-employee-error" className="mt-1.5 text-xs text-destructive flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5" />
            {addError}
          </p>
        )}
      </div>

      {/* Import / export */}
      <div className="flex gap-2 mb-1">
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleUpload} />
        <Button size="sm" variant="outline" className="gap-1 flex-1" onClick={() => fileRef.current?.click()} loading={!!upload} disabled={adding || saving}>
          {!upload && <Upload className="w-4 h-4" />}
          {upload ? 'Uploading…' : 'Upload Excel'}
        </Button>
        <Button size="sm" variant="outline" className="gap-1 flex-1" onClick={handleDownload} disabled={!!upload}>
          <Download className="w-4 h-4" /> Download Excel
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground mb-3">Upload: names in the first column (Excel, CSV, or a Google Sheet downloaded as .xlsx).</p>

      {upload && (
        <div className="mb-3 rounded-lg border bg-muted/40 p-3" aria-live="polite">
          <div className="flex justify-between text-xs font-medium mb-1.5">
            <span>Adding employees…</span>
            <span>{upload.done} of {upload.total}</span>
          </div>
          <Progress value={Math.round((upload.done / upload.total) * 100)} className="h-2" />
        </div>
      )}

      {/* List */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" />
          {ready ? `${employees.length} employee${employees.length === 1 ? '' : 's'}` : 'Loading…'}
        </p>
        {employees.length > 8 && (
          <div className="relative w-44">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Search…" className="h-8 pl-8 text-xs" aria-label="Search employees" />
          </div>
        )}
      </div>

      {!ready ? (
        <div className="space-y-1.5" aria-busy="true">
          {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-11 w-full rounded-lg" />)}
        </div>
      ) : employees.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-6 rounded-lg border border-dashed">
          No employees yet. Add a name above or upload an Excel file.
        </p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">No employees match “{filter}”.</p>
      ) : (
        <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
          <AnimatePresence initial={false}>
            {visible.map(name => (
              <motion.div
                key={name}
                layout
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="p-2.5 rounded-lg bg-muted/50 border transition-colors hover:border-primary/40"
              >
                {editingName === name ? (
                  <div>
                    <div className="flex items-center gap-2">
                      <Input
                        value={editValue}
                        onChange={e => { setEditValue(e.target.value); if (editError) setEditError(null); }}
                        onKeyDown={e => {
                          if (e.key === 'Enter') handleUpdate(name);
                          if (e.key === 'Escape') setEditingName(null);
                        }}
                        aria-invalid={!!editError}
                        aria-label={`New name for ${name}`}
                        className={`h-8 text-sm ${editError ? 'border-destructive focus-visible:ring-destructive' : ''}`}
                        autoFocus
                      />
                      <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-slot-available" onClick={() => handleUpdate(name)} loading={saving} aria-label="Save name">
                        {!saving && <Check className="w-4 h-4" />}
                      </Button>
                      <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => setEditingName(null)} disabled={saving} aria-label="Cancel rename">
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                    {editError && (
                      <p className="mt-1 text-xs text-destructive flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        {editError}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium truncate">{name}</span>
                    <div className="flex gap-1 shrink-0">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-9 w-9 sm:h-7 sm:w-7 p-0 text-muted-foreground hover:text-foreground"
                        onClick={() => startEdit(name)}
                        disabled={busy}
                        aria-label={`Rename ${name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-9 w-9 sm:h-7 sm:w-7 p-0 text-muted-foreground hover:text-destructive"
                        onClick={() => setToDelete(name)}
                        disabled={busy}
                        aria-label={`Remove ${name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
