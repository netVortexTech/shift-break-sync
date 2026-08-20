import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import { LunchRequest, ShiftName } from '@/types/lunch';
import { supabase } from '@/integrations/supabase/client';
import { getShiftDate, localYmd } from '@/lib/shifts';

interface AppState {
  activeShift: ShiftName;
  setActiveShift: (s: ShiftName) => void;
  requests: LunchRequest[];
  addRequest: (employeeName: string, lunchTime: string) => Promise<void>;
  approveRequest: (id: string) => Promise<void>;
  rejectRequest: (id: string) => Promise<void>;
  bulkApprove: () => Promise<void>;
  resetSchedule: () => Promise<void>;
  deleteRequest: (id: string) => Promise<void>;
  getSlotCount: (lunchTime: string) => number;
  employees: string[];
  addEmployee: (name: string) => Promise<void>;
  updateEmployee: (oldName: string, newName: string) => Promise<void>;
  deleteEmployee: (name: string) => Promise<void>;
  loading: boolean;
  spreadsheetId: string;
  setSpreadsheetId: (id: string) => Promise<void>;
  slotsVisible: boolean;
  setSlotsVisible: (visible: boolean) => Promise<void>;
  regenerateSheet: () => Promise<void>;
  maxPerSlot: Record<ShiftName, number>;
  setMaxPerSlot: (shift: ShiftName, value: number) => Promise<void>;
  getMaxPerSlot: (shift: ShiftName) => number;
  resyncShift: (shift: ShiftName) => Promise<number>;
}

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [activeShift, setActiveShiftLocal] = useState<ShiftName>('morning');
  const [requests, setRequests] = useState<LunchRequest[]>([]);
  const [employees, setEmployees] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [spreadsheetId, setSpreadsheetIdLocal] = useState('');
  const [slotsVisible, setSlotsVisibleLocal] = useState(false);
  const [maxPerSlot, setMaxPerSlotState] = useState<Record<ShiftName, number>>({
    night: 3, morning: 3, afternoon: 3,
  });

  const today = localYmd(new Date());
  const tomorrow = localYmd(new Date(Date.now() + 86400000));
  // Effective date for the currently active shift (night shift = tomorrow).
  const shiftDate = getShiftDate(activeShift);

  // Load employees
  useEffect(() => {
    const loadEmployees = () => {
      supabase.from('employees').select('name').order('name').then(({ data }) => {
        if (data) setEmployees(data.map(e => e.name));
      });
    };
    loadEmployees();

    const channel = supabase.channel('employees-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'employees' }, () => {
        loadEmployees();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  // Load active shift
  useEffect(() => {
    supabase.from('app_settings').select('value').eq('key', 'active_shift').single().then(({ data }) => {
      if (data) setActiveShiftLocal(data.value as ShiftName);
    });

    supabase.from('app_settings').select('value').eq('key', 'spreadsheet_id').single().then(({ data }) => {
      if (data) setSpreadsheetIdLocal(data.value);
    });

    supabase.from('app_settings').select('value').eq('key', 'slots_visible').single().then(({ data }) => {
      if (data) setSlotsVisibleLocal(data.value === 'true');
    });

    supabase.from('app_settings').select('key,value').in('key', [
      'max_per_slot_night', 'max_per_slot_morning', 'max_per_slot_afternoon',
    ]).then(({ data }) => {
      if (data) {
        const next = { night: 3, morning: 3, afternoon: 3 } as Record<ShiftName, number>;
        for (const row of data) {
          const shift = (row.key as string).replace('max_per_slot_', '') as ShiftName;
          const n = parseInt(row.value, 10);
          if (!Number.isNaN(n) && shift in next) next[shift] = Math.min(10, Math.max(1, n));
        }
        setMaxPerSlotState(next);
      }
    });

    const channel = supabase.channel('settings-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'app_settings' }, (payload) => {
        const row = payload.new as any;
        if (row?.key === 'active_shift') {
          setActiveShiftLocal(row.value as ShiftName);
        }
        if (row?.key === 'slots_visible') {
          setSlotsVisibleLocal(row.value === 'true');
        }
        if (typeof row?.key === 'string' && row.key.startsWith('max_per_slot_')) {
          const shift = row.key.replace('max_per_slot_', '') as ShiftName;
          const n = parseInt(row.value, 10);
          if (!Number.isNaN(n)) {
            setMaxPerSlotState(prev => ({ ...prev, [shift]: Math.min(10, Math.max(1, n)) }));
          }
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  // Load requests for today AND tomorrow (night shift records live on tomorrow's date)
  useEffect(() => {
    setLoading(true);
    supabase.from('lunch_requests').select('*').in('date', [today, tomorrow]).then(({ data }) => {
      if (data) {
        setRequests(data.map(r => ({
          id: r.id,
          employeeName: r.employee_name,
          shift: r.shift as ShiftName,
          lunchTime: r.lunch_time,
          status: r.status as 'pending' | 'approved' | 'rejected',
          date: r.date,
          timestamp: r.created_at,
        })));
      }
      setLoading(false);
    });

    const channel = supabase.channel('requests-changes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'lunch_requests' }, (payload) => {
        const r = payload.new as any;
        if (r.date === today || r.date === tomorrow) {
          setRequests(prev => {
            if (prev.some(p => p.id === r.id)) return prev;
            return [...prev, {
              id: r.id,
              employeeName: r.employee_name,
              shift: r.shift as ShiftName,
              lunchTime: r.lunch_time,
              status: r.status as 'pending' | 'approved' | 'rejected',
              date: r.date,
              timestamp: r.created_at,
            }];
          });
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'lunch_requests' }, (payload) => {
        const r = payload.new as any;
        setRequests(prev => prev.map(p => p.id === r.id ? {
          ...p,
          status: r.status as 'pending' | 'approved' | 'rejected',
        } : p));
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'lunch_requests' }, (payload) => {
        const r = payload.old as any;
        setRequests(prev => prev.filter(p => p.id !== r.id));
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [today, tomorrow]);

  const setActiveShift = useCallback(async (s: ShiftName) => {
    setActiveShiftLocal(s);
    await supabase.from('app_settings').update({ value: s, updated_at: new Date().toISOString() }).eq('key', 'active_shift');
  }, []);

  const addRequest = useCallback(async (employeeName: string, lunchTime: string) => {
    // Night shift requests are filed on the next calendar day
    const requestDate = getShiftDate(activeShift);
    // A database trigger cleans up any existing rejected row for the same slot before insert.

    const { error } = await supabase.from('lunch_requests').insert({
      employee_name: employeeName,
      shift: activeShift,
      lunch_time: lunchTime,
      status: 'pending',
      date: requestDate,
    });
    if (error) throw new Error(error.message);
  }, [activeShift]);

  const getResolvedSheetId = useCallback(() => {
    let sheetId = spreadsheetId;
    const match = spreadsheetId.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (match) sheetId = match[1];
    return sheetId;
  }, [spreadsheetId]);

  const syncToSheets = useCallback(async (rows: string[][]) => {
    if (!spreadsheetId || rows.length === 0) return;
    const sheetId = getResolvedSheetId();
    // Retry once — a transient failure used to silently drop names from the sheet.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { error } = await supabase.functions.invoke('sync-to-sheets', {
          body: { spreadsheetId: sheetId, rows },
        });
        if (!error) return;
        console.error('Sheet sync error:', error);
      } catch (e) {
        console.error('Failed to sync to sheets:', e);
      }
      if (attempt === 0) await new Promise(res => setTimeout(res, 1200));
    }
  }, [spreadsheetId, getResolvedSheetId]);

  // Always push the full authoritative set of approved rows for a shift/date,
  // read straight from the database (local state can be stale mid-approval).
  const syncShiftFromDb = useCallback(async (shift: ShiftName, date: string) => {
    if (!spreadsheetId) return 0;
    const { data, error } = await supabase
      .from('lunch_requests')
      .select('*')
      .eq('shift', shift)
      .eq('date', date)
      .eq('status', 'approved');
    if (error || !data || data.length === 0) return 0;
    const rows = data.map(r => [r.date, r.shift, r.employee_name, r.lunch_time, 'approved', r.created_at]);
    await syncToSheets(rows);
    return rows.length;
  }, [spreadsheetId, syncToSheets]);

  const approveRequest = useCallback(async (id: string) => {
    const { data, error } = await supabase
      .from('lunch_requests')
      .update({ status: 'approved' })
      .eq('id', id)
      .select('shift,date')
      .single();
    if (error || !data) return;
    await syncShiftFromDb(data.shift as ShiftName, data.date);
  }, [syncShiftFromDb]);

  const bulkApprove = useCallback(async () => {
    const pending = requests.filter(r => r.status === 'pending' && r.shift === activeShift && r.date === shiftDate);
    if (pending.length === 0) return;

    const ids = pending.map(r => r.id);
    await supabase.from('lunch_requests').update({ status: 'approved' }).in('id', ids);
    await syncShiftFromDb(activeShift, shiftDate);
  }, [requests, activeShift, shiftDate, syncShiftFromDb]);

  const setSpreadsheetId = useCallback(async (id: string) => {
    setSpreadsheetIdLocal(id);
    await supabase.from('app_settings').upsert({ key: 'spreadsheet_id', value: id, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  }, []);

  const setSlotsVisible = useCallback(async (visible: boolean) => {
    setSlotsVisibleLocal(visible);
    await supabase.from('app_settings').upsert({ key: 'slots_visible', value: String(visible), updated_at: new Date().toISOString() }, { onConflict: 'key' });
  }, []);

  const regenerateSheet = useCallback(async () => {
    if (!spreadsheetId) {
      throw new Error('No spreadsheet ID configured');
    }
    const sheetId = getResolvedSheetId();
    // Send all approved requests for today + tomorrow as rows to trigger regeneration
    const approved = requests.filter(r => r.status === 'approved' && (r.date === today || r.date === tomorrow));
    const rows = approved.length > 0
      ? approved.map(r => [r.date, r.shift, r.employeeName, r.lunchTime, 'approved', r.timestamp])
      : [[today, 'morning', '_regenerate_', '00:00 – 00:30', 'approved', new Date().toISOString()]];

    const { error } = await supabase.functions.invoke('sync-to-sheets', {
      body: { spreadsheetId: sheetId, rows },
    });
    if (error) throw error;
  }, [spreadsheetId, getResolvedSheetId, requests, today, tomorrow]);

  const rejectRequest = useCallback(async (id: string) => {
    await supabase.from('lunch_requests').update({ status: 'rejected' }).eq('id', id);
  }, []);

  const deleteRequest = useCallback(async (id: string) => {
    await supabase.from('lunch_requests').delete().eq('id', id);
  }, []);

  const resetSchedule = useCallback(async () => {
    // Wipe both today's day-shifts and tomorrow's night-shift records
    await supabase.from('lunch_requests').delete().in('date', [today, tomorrow]);
  }, [today, tomorrow]);

  const getSlotCount = useCallback((lunchTime: string) => {
    return requests.filter(r =>
      r.lunchTime === lunchTime &&
      r.shift === activeShift &&
      r.date === shiftDate &&
      (r.status === 'approved' || r.status === 'pending')
    ).length;
  }, [requests, activeShift, shiftDate]);

  // Employee CRUD
  const addEmployee = useCallback(async (name: string) => {
    await supabase.from('employees').insert({ name });
  }, []);

  const updateEmployee = useCallback(async (oldName: string, newName: string) => {
    await supabase.from('employees').update({ name: newName }).eq('name', oldName);
  }, []);

  const deleteEmployee = useCallback(async (name: string) => {
    await supabase.from('employees').delete().eq('name', name);
  }, []);

  const setMaxPerSlot = useCallback(async (shift: ShiftName, value: number) => {
    const clamped = Math.min(10, Math.max(1, Math.round(value)));
    setMaxPerSlotState(prev => ({ ...prev, [shift]: clamped }));
    await supabase.from('app_settings').upsert(
      { key: `max_per_slot_${shift}`, value: String(clamped), updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    );
  }, []);

  const getMaxPerSlot = useCallback((shift: ShiftName) => maxPerSlot[shift] ?? 3, [maxPerSlot]);

  const resyncShift = useCallback(async (shift: ShiftName) => {
    if (!spreadsheetId) throw new Error('No spreadsheet ID configured');
    const date = getShiftDate(shift);
    const approved = requests.filter(r => r.status === 'approved' && r.shift === shift && r.date === date);
    if (approved.length === 0) return 0;
    const rows = approved.map(r => [r.date, r.shift, r.employeeName, r.lunchTime, 'approved', r.timestamp]);
    await syncToSheets(rows);
    return approved.length;
  }, [spreadsheetId, requests, syncToSheets]);

  return (
    <AppContext.Provider value={{
      activeShift, setActiveShift,
      requests, addRequest, approveRequest, rejectRequest, bulkApprove,
      resetSchedule, deleteRequest, getSlotCount,
      employees, addEmployee, updateEmployee, deleteEmployee,
      loading,
      spreadsheetId, setSpreadsheetId,
      slotsVisible, setSlotsVisible,
      regenerateSheet,
      maxPerSlot, setMaxPerSlot, getMaxPerSlot,
      resyncShift,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
