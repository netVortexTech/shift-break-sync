import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

async function requireAdmin(req: Request): Promise<{ ok: true } | { ok: false; response: Response }> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return { ok: false, response: new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }) };
  }
  const token = authHeader.replace('Bearer ', '');
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } }
  );
  const { data: claimsData, error: claimsErr } = await supabase.auth.getClaims(token);
  if (claimsErr || !claimsData?.claims?.sub) {
    return { ok: false, response: new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }) };
  }
  const { data: isAdmin, error: roleErr } = await supabase.rpc('has_role', { _user_id: claimsData.claims.sub, _role: 'admin' });
  if (roleErr || !isAdmin) {
    return { ok: false, response: new Response(JSON.stringify({ error: 'Forbidden: admin role required' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }) };
  }
  return { ok: true };
}

async function getAccessToken(serviceAccount: { client_email: string; private_key: string }) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: serviceAccount.client_email,
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now,
  };

  const encode = (obj: unknown) => btoa(JSON.stringify(obj)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const unsignedToken = `${encode(header)}.${encode(payload)}`;

  const pemContents = serviceAccount.private_key
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\n/g, '');
  const binaryKey = Uint8Array.from(atob(pemContents), c => c.charCodeAt(0));

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8', binaryKey,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false, ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5', cryptoKey,
    new TextEncoder().encode(unsignedToken)
  );

  const signatureB64 = btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

  const jwt = `${unsignedToken}.${signatureB64}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}`,
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok) {
    throw new Error(`Token exchange failed: ${JSON.stringify(tokenData)}`);
  }
  return tokenData.access_token as string;
}

function sheetNameForDate(dateStr: string): string {
  // dateStr is YYYY-MM-DD; build a stable "Month Day" sheet name without timezone shifts.
  const months = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  const [, m, d] = dateStr.split('-').map(Number) as unknown as [number, number, number];
  return `${months[m - 1]} ${d}`;
}

function normalizeShift(raw: string): string {
  const lower = (raw || '').toLowerCase().trim();
  if (lower === 'morning' || lower.includes('morning')) return 'morning';
  if (lower === 'afternoon' || lower.includes('afternoon')) return 'afternoon';
  if (lower === 'night' || lower.includes('night')) return 'night';
  return '';
}

async function getSheetId(spreadsheetId: string, sheetName: string, accessToken: string): Promise<number | null> {
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const meta = await metaRes.json();
  const sheet = (meta.sheets || []).find((s: any) => s.properties.title === sheetName);
  return sheet ? sheet.properties.sheetId : null;
}

async function ensureSheetExists(spreadsheetId: string, sheetName: string, accessToken: string) {
  const existingId = await getSheetId(spreadsheetId, sheetName, accessToken);
  if (existingId !== null) return;

  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        requests: [{ addSheet: { properties: { title: sheetName } } }],
      }),
    }
  );
}

async function clearSheet(spreadsheetId: string, sheetName: string, accessToken: string) {
  const sheetId = await getSheetId(spreadsheetId, sheetName, accessToken);
  if (sheetId === null) return;

  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        requests: [{
          updateCells: {
            range: { sheetId, startRowIndex: 0, startColumnIndex: 0 },
            fields: 'userEnteredValue,userEnteredFormat',
          },
        }],
      }),
    }
  );
}

async function fetchShiftCaps(): Promise<Record<string, number>> {
  const defaults = { night: 3, morning: 3, afternoon: 3 };
  try {
    const url = `${Deno.env.get('SUPABASE_URL')}/rest/v1/app_settings?key=in.(max_per_slot_night,max_per_slot_morning,max_per_slot_afternoon)&select=key,value`;
    const res = await fetch(url, {
      headers: {
        apikey: Deno.env.get('SUPABASE_ANON_KEY')!,
        Authorization: `Bearer ${Deno.env.get('SUPABASE_ANON_KEY')!}`,
      },
    });
    if (!res.ok) return defaults;
    const rows = await res.json() as { key: string; value: string }[];
    for (const r of rows) {
      const shift = r.key.replace('max_per_slot_', '');
      const n = parseInt(r.value, 10);
      if (!Number.isNaN(n) && shift in defaults) {
        (defaults as any)[shift] = Math.min(10, Math.max(1, n));
      }
    }
  } catch (e) {
    console.error('Failed to load shift caps, using defaults', e);
  }
  return defaults;
}

async function generateScheduleView(spreadsheetId: string, accessToken: string) {
  // 1. GET RAW DATA
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent('RAW_DATA')}!A:F`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!res.ok) {
    const err = await res.text();
    console.error('Failed to read RAW_DATA:', err);
    return;
  }

  const data = await res.json();
  const rows: string[][] = data.values || [];
  const records = rows.slice(1); // skip header

  if (records.length === 0) {
    console.log('No records found in RAW_DATA');
    return;
  }

  const caps = await fetchShiftCaps();

  // We rebuild the formatted sheets for today AND tomorrow (night-shift records live on tomorrow's date).
  const now = new Date();
  const ymd = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const targetDates = [ymd(now), ymd(tomorrow)];

  for (const targetDate of targetDates) {
    await renderDateSheet(spreadsheetId, accessToken, records, targetDate, caps);
  }

  // Cleanup: delete date tabs older than 48 hours to prevent accumulation
  await cleanupOldSheets(spreadsheetId, accessToken, now);
}

async function cleanupOldSheets(spreadsheetId: string, accessToken: string, now: Date) {
  try {
    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!metaRes.ok) return;
    const meta = await metaRes.json();
    const sheets: { properties: { sheetId: number; title: string } }[] = meta.sheets || [];

    const months: Record<string, number> = {
      January: 0, February: 1, March: 2, April: 3, May: 4, June: 5,
      July: 6, August: 7, September: 8, October: 9, November: 10, December: 11,
    };
    const cutoffMs = now.getTime() - 48 * 60 * 60 * 1000;
    const currentYear = now.getFullYear();

    const toDelete: number[] = [];
    for (const s of sheets) {
      const title = s.properties.title;
      if (title === 'RAW_DATA') continue;
      const match = title.match(/^([A-Za-z]+)\s+(\d{1,2})$/);
      if (!match) continue;
      const monthIdx = months[match[1]];
      if (monthIdx === undefined) continue;
      const day = parseInt(match[2], 10);
      // If the month/day is more than ~6 months in the future, it belongs to last year
      let year = currentYear;
      const candidate = new Date(year, monthIdx, day, 23, 59, 59);
      if (candidate.getTime() - now.getTime() > 180 * 24 * 60 * 60 * 1000) {
        year -= 1;
      }
      const tabDate = new Date(year, monthIdx, day, 23, 59, 59);
      if (tabDate.getTime() < cutoffMs) {
        toDelete.push(s.properties.sheetId);
      }
    }

    if (toDelete.length === 0) return;

    const requests = toDelete.map((sheetId) => ({ deleteSheet: { sheetId } }));
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ requests }),
      }
    );
    if (!res.ok) {
      console.error(`Cleanup failed [${res.status}]:`, await res.text());
    } else {
      console.log(`Deleted ${toDelete.length} old date tab(s)`);
    }
  } catch (e) {
    console.error('cleanupOldSheets error:', e);
  }
}

async function renderDateSheet(
  spreadsheetId: string,
  accessToken: string,
  records: string[][],
  targetDate: string,
  caps: Record<string, number>,
) {
  const dateRecords = records.filter(row => (row[0] || '').trim() === targetDate);
  if (dateRecords.length === 0) {
    console.log(`No records for ${targetDate}, skipping sheet render`);
    return;
  }

  // GROUP by shift and time
  const grouped: Record<string, Record<string, string[]>> = {
    night: {},
    morning: {},
    afternoon: {},
  };

  for (const row of dateRecords) {
    const shift = normalizeShift(row[1]);
    const name = row[2] || '';
    const time = row[3] || '';

    if (!shift || !name || !time) continue;
    if (!grouped[shift]) continue;

    if (!grouped[shift][time]) {
      grouped[shift][time] = [];
    }
    if (!grouped[shift][time].includes(name)) {
      grouped[shift][time].push(name);
    }
  }

  // FORMAT each shift section — track row positions for styling
  interface ShiftSection { titleRow: number; headerRow: number; dataStartRow: number; dataEndRow: number; shift: string; endCol: number; }
  const sections: ShiftSection[] = [];
  let currentRow = 0;
  const SPACER_ROWS = 3;
  let maxCols = 4; // at minimum Time + 3 agents

  function formatShift(title: string, shiftKey: string, shiftData: Record<string, string[]>, cap: number) {
    const output: string[][] = [];
    const sortedTimes = Object.keys(shiftData).sort();

    if (sortedTimes.length === 0) return output;

    // Total columns = 1 (time) + cap (agents)
    const totalCols = 1 + cap;
    if (totalCols > maxCols) maxCols = totalCols;

    // Title row spans full width
    const titleRow = currentRow;
    const titleArr = new Array(totalCols).fill('');
    titleArr[0] = title;
    output.push(titleArr);
    currentRow++;

    // Header row
    const headerRow = currentRow;
    const headerArr = ['Time Slot'];
    for (let i = 1; i <= cap; i++) headerArr.push(`Agent ${i}`);
    output.push(headerArr);
    currentRow++;

    const dataStartRow = currentRow;
    for (const time of sortedTimes) {
      const agents = shiftData[time];
      const row: string[] = [time];
      for (let i = 0; i < cap; i++) row.push(agents[i] || '');
      output.push(row);
      currentRow++;
    }
    const dataEndRow = currentRow;

    for (let s = 0; s < SPACER_ROWS; s++) {
      output.push(['']);
      currentRow++;
    }

    sections.push({ titleRow, headerRow, dataStartRow, dataEndRow, shift: shiftKey, endCol: totalCols });
    return output;
  }

  // Order: Night first (night shift carries into the next day), then Morning, then Afternoon.
  const finalData = [
    ...formatShift('Night Shift', 'night', grouped.night, caps.night ?? 3),
    ...formatShift('Morning Shift', 'morning', grouped.morning, caps.morning ?? 3),
    ...formatShift('Afternoon Shift', 'afternoon', grouped.afternoon, caps.afternoon ?? 3),
  ];

  if (finalData.length === 0) {
    console.log(`No shift data to write for ${targetDate}`);
    return;
  }

  // WRITE to the date's formatted sheet
  const sheetName = sheetNameForDate(targetDate);
  await ensureSheetExists(spreadsheetId, sheetName, accessToken);
  await clearSheet(spreadsheetId, sheetName, accessToken);

  // Unmerge all cells first to avoid conflicts
  const preSheetId = await getSheetId(spreadsheetId, sheetName, accessToken);
  if (preSheetId !== null) {
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          requests: [{
            unmergeCells: {
              range: { sheetId: preSheetId, startRowIndex: 0, endRowIndex: 1000, startColumnIndex: 0, endColumnIndex: Math.max(11, maxCols + 1) },
            },
          }],
        }),
      }
    );
  }

  const encodedSheet = encodeURIComponent(sheetName);

  const writeRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodedSheet}!A1?valueInputOption=RAW`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ values: finalData }),
    }
  );

  if (!writeRes.ok) {
    const err = await writeRes.text();
    throw new Error(`Failed to write schedule to "${sheetName}" [${writeRes.status}]: ${err}`);
  }

  console.log(`Schedule view written to "${sheetName}" sheet (${finalData.length} rows)`);

  // APPLY FORMATTING
  const sheetId = await getSheetId(spreadsheetId, sheetName, accessToken);
  if (sheetId === null) {
    throw new Error(`Could not find sheetId for "${sheetName}" while applying formatting`);
  }

  const c = (r: number, g: number, b: number) => ({ red: r, green: g, blue: b });

  const shiftColors: Record<string, { title: ReturnType<typeof c>; headerBg: ReturnType<typeof c>; dataBg: ReturnType<typeof c>; timeBg: ReturnType<typeof c> }> = {
    morning: {
      title: c(1, 0.84, 0.4),
      headerBg: c(0.98, 0.93, 0.75),
      dataBg: c(1, 0.97, 0.88),
      timeBg: c(0.96, 0.88, 0.65),
    },
    afternoon: {
      title: c(0.36, 0.72, 0.82),
      headerBg: c(0.78, 0.92, 0.96),
      dataBg: c(0.9, 0.96, 0.98),
      timeBg: c(0.65, 0.85, 0.92),
    },
    night: {
      title: c(0.47, 0.35, 0.75),
      headerBg: c(0.82, 0.78, 0.94),
      dataBg: c(0.92, 0.9, 0.97),
      timeBg: c(0.72, 0.65, 0.88),
    },
  };

  const cellFormat = (startRow: number, endRow: number, startCol: number, endCol: number, bgColor: ReturnType<typeof c>, bold = false, fontSize = 10, textColor?: ReturnType<typeof c>) => ({
    repeatCell: {
      range: { sheetId, startRowIndex: startRow, endRowIndex: endRow, startColumnIndex: startCol, endColumnIndex: endCol },
      cell: {
        userEnteredFormat: {
          backgroundColor: bgColor,
          textFormat: { bold, fontSize, foregroundColor: textColor || c(0.1, 0.1, 0.1) },
          horizontalAlignment: 'CENTER',
          verticalAlignment: 'MIDDLE',
          borders: {
            top: { style: 'SOLID', color: c(0.8, 0.8, 0.8) },
            bottom: { style: 'SOLID', color: c(0.8, 0.8, 0.8) },
            left: { style: 'SOLID', color: c(0.8, 0.8, 0.8) },
            right: { style: 'SOLID', color: c(0.8, 0.8, 0.8) },
          },
        },
      },
      fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment,borders)',
    },
  });

  // PHASE 1: cell formatting (colors, bold, borders) — one request per section piece
  const formatRequests: any[] = [];
  for (const section of sections) {
    const colors = shiftColors[section.shift];
    if (!colors) continue;

    formatRequests.push(cellFormat(section.titleRow, section.titleRow + 1, 0, section.endCol, colors.title, true, 14, c(1, 1, 1)));
    formatRequests.push(cellFormat(section.headerRow, section.headerRow + 1, 0, section.endCol, colors.headerBg, true, 11));
    if (section.dataEndRow > section.dataStartRow) {
      formatRequests.push(cellFormat(section.dataStartRow, section.dataEndRow, 0, 1, colors.timeBg, true, 10));
      formatRequests.push(cellFormat(section.dataStartRow, section.dataEndRow, 1, section.endCol, colors.dataBg, false, 10));
    }
  }

  // PHASE 2: merges (title rows) — separated so a merge failure can't kill the colors
  const mergeRequests: any[] = sections
    .filter((s) => shiftColors[s.shift])
    .map((s) => ({
      mergeCells: {
        range: { sheetId, startRowIndex: s.titleRow, endRowIndex: s.titleRow + 1, startColumnIndex: 0, endColumnIndex: s.endCol },
        mergeType: 'MERGE_ALL',
      },
    }));

  // PHASE 3: column widths
  const dimensionRequests: any[] = [
    {
      updateDimensionProperties: {
        range: { sheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: 1 },
        properties: { pixelSize: 180 },
        fields: 'pixelSize',
      },
    },
    {
      updateDimensionProperties: {
        range: { sheetId, dimension: 'COLUMNS', startIndex: 1, endIndex: maxCols },
        properties: { pixelSize: 250 },
        fields: 'pixelSize',
      },
    },
  ];

  async function runBatch(label: string, requests: any[]) {
    if (requests.length === 0) return;
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ requests }),
      }
    );
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Sheet "${sheetName}" — ${label} batch failed [${res.status}]: ${err}`);
    }
    console.log(`Sheet "${sheetName}" — ${label} batch ok (${requests.length} requests)`);
  }

  await runBatch('cell-format', formatRequests);
  await runBatch('merges', mergeRequests);
  await runBatch('dimensions', dimensionRequests);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Require authenticated admin caller
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  try {
    const saKeyJson = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_KEY');
    if (!saKeyJson) {
      throw new Error('GOOGLE_SERVICE_ACCOUNT_KEY is not configured');
    }

    const serviceAccount = JSON.parse(saKeyJson);
    const accessToken = await getAccessToken(serviceAccount);

    const { spreadsheetId, rows, replace } = await req.json();

    if (!spreadsheetId) {
      throw new Error('spreadsheetId is required');
    }

    const isReplace = replace && typeof replace.shift === 'string' && typeof replace.date === 'string';
    if (!Array.isArray(rows) || (!isReplace && rows.length === 0)) {
      throw new Error('rows array is required and must not be empty');
    }

    await ensureSheetExists(spreadsheetId, 'RAW_DATA', accessToken);
    const HEADER = ['Date', 'Shift', 'Employee', 'Time', 'Status', 'Timestamp'];
    let data: any = {};

    if (isReplace) {
      // Authoritative replace: drop every RAW_DATA row for this shift/date, then write the current set.
      const readRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/RAW_DATA!A:F`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!readRes.ok) throw new Error(`Failed to read RAW_DATA [${readRes.status}]: ${await readRes.text()}`);
      const existing: string[][] = ((await readRes.json()).values || []).slice(1);
      const targetShift = normalizeShift(replace.shift);
      const kept = existing.filter(r => !(r[0] === replace.date && normalizeShift(r[1]) === targetShift));
      const finalValues = [HEADER, ...kept, ...rows];

      const clearRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/RAW_DATA!A:F:clear`,
        { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!clearRes.ok) throw new Error(`Failed to clear RAW_DATA [${clearRes.status}]: ${await clearRes.text()}`);

      const writeRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/RAW_DATA!A1?valueInputOption=RAW`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ values: finalValues }),
        }
      );
      data = await writeRes.json();
      if (!writeRes.ok) throw new Error(`Google Sheets API error [${writeRes.status}]: ${JSON.stringify(data)}`);
    } else {
      const headerCheck = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent('RAW_DATA')}!A1:F1`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const headerData = await headerCheck.json();
      if (!headerData.values || headerData.values.length === 0) {
        await fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent('RAW_DATA')}!A1:F1?valueInputOption=RAW`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
            body: JSON.stringify({ values: [HEADER] }),
          }
        );
      }

      const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent('RAW_DATA')}!A:F:append?valueInputOption=USER_ENTERED`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ values: rows }),
      });
      data = await response.json();
      if (!response.ok) {
        throw new Error(`Google Sheets API error [${response.status}]: ${JSON.stringify(data)}`);
      }
    }

    // Generate formatted schedule view after successful append
    await generateScheduleView(spreadsheetId, accessToken);

    return new Response(JSON.stringify({ success: true, updatedRows: data.updates?.updatedRows }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: unknown) {
    console.error('Sync to sheets error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ success: false, error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
