// Customer-side print history. Everything here is saved in this browser's localStorage only.

export type HistoryStatus = 'new' | 'printing' | 'printed' | 'done' | 'problem' | 'gone';

export type SavedPrintFile = { name: string; pages: number; copies: number; estimate: number };

export type SavedPrint = {
  printId: string;
  slug: string;
  shopName: string;
  serviceName: string;
  files: SavedPrintFile[];
  pages: number;
  copies: number;
  color: string;
  sides: string;
  note: string;
  estimate: number;
  showEstimate: boolean;
  status: HistoryStatus;
  submittedAt: number;
  printingAt: number | null;
  printedAt: number | null;
  doneAt: number | null;
  paidAmount: number | null;
  cleanupAt: number | null;
  updatedAt: number | null;
};

export type StatusJob = {
  id: number;
  service_name: string;
  file_name: string;
  status: 'new' | 'printing' | 'printed' | 'done' | 'deleted';
  problem: number;
  pages: number;
  copies: number;
  color: string;
  sides: string;
  price_estimate: number;
  paid_amount?: number;
  paid_at?: string | null;
  note?: string | null;
  created_at: string;
  updated_at: string;
  printing_at?: string | null;
  printed_at?: string | null;
  cleanup_at?: string | null;
};

const STORAGE_KEY = 'printmitra_my_prints_v1';
const MAX_SAVED = 40;

function toMs(iso?: string | null): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : null;
}

function minMs(values: Array<string | null | undefined>): number | null {
  const nums = values.map(toMs).filter((n): n is number => n !== null);
  return nums.length ? Math.min(...nums) : null;
}

function maxMs(values: Array<string | null | undefined>): number | null {
  const nums = values.map(toMs).filter((n): n is number => n !== null);
  return nums.length ? Math.max(...nums) : null;
}

export function loadSavedPrints(): SavedPrint[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (p): p is SavedPrint =>
          !!p && typeof p === 'object' && typeof (p as SavedPrint).printId === 'string' && typeof (p as SavedPrint).slug === 'string'
      )
      .map((p) => ({ ...p, files: Array.isArray(p.files) ? p.files : [] }));
  } catch {
    return [];
  }
}

function writeSavedPrints(list: SavedPrint[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_SAVED)));
  } catch {
    // storage full or blocked — history stays in memory for this visit
  }
}

export function shopSavedPrints(slug: string): SavedPrint[] {
  return loadSavedPrints().filter((p) => p.slug === slug);
}

export function upsertSavedPrint(record: SavedPrint): SavedPrint[] {
  const all = loadSavedPrints().filter((p) => !(p.slug === record.slug && p.printId === record.printId));
  all.unshift(record);
  all.sort((a, b) => b.submittedAt - a.submittedAt);
  writeSavedPrints(all);
  return all.filter((p) => p.slug === record.slug);
}

export function clearSavedPrints(slug: string): SavedPrint[] {
  writeSavedPrints(loadSavedPrints().filter((p) => p.slug !== slug));
  return [];
}

/** Merge fresh status data from the public status API into a saved record. */
export function applyStatus(record: SavedPrint, jobs: StatusJob[]): SavedPrint {
  if (!jobs.length) return record;
  const statuses = jobs.map((j) => j.status);
  const anyProblem = jobs.some((j) => !!j.problem);
  const allDone = statuses.every((s) => s === 'done');
  const allPrinted = statuses.every((s) => s === 'printed' || s === 'done');
  const anyStarted = statuses.some((s) => s === 'printing' || s === 'printed' || s === 'done');
  const status: HistoryStatus = anyProblem ? 'problem' : allDone ? 'done' : allPrinted ? 'printed' : anyStarted ? 'printing' : 'new';

  const submittedAt = minMs(jobs.map((j) => j.created_at)) ?? record.submittedAt;
  const printingAt = minMs(jobs.map((j) => j.printing_at)) ?? record.printingAt ?? null;
  const printedAt =
    maxMs(jobs.filter((j) => j.status === 'printed' || j.status === 'done').map((j) => j.printed_at || (j.status === 'printed' ? j.updated_at : null))) ??
    record.printedAt ??
    null;
  const doneAt = status === 'done' ? maxMs(jobs.map((j) => j.paid_at || j.updated_at)) ?? record.doneAt ?? null : record.doneAt ?? null;
  const paidSum = jobs.reduce((sum, j) => sum + (Number(j.paid_amount) || 0), 0);
  const paidAmount = paidSum > 0 ? paidSum : record.paidAmount ?? null;
  const estimate = jobs.reduce((sum, j) => sum + (Number(j.price_estimate) || 0), 0) || record.estimate;
  const files: SavedPrintFile[] = jobs.map((j) => ({
    name: j.file_name,
    pages: Math.max(1, Number(j.pages) || 1),
    copies: Math.max(1, Number(j.copies) || 1),
    estimate: Number(j.price_estimate) || 0,
  }));
  const note = jobs.find((j) => j.note && String(j.note).trim())?.note || record.note;
  const cleanupAt = maxMs(jobs.map((j) => j.cleanup_at)) ?? record.cleanupAt ?? null;
  const updatedAt = maxMs(jobs.map((j) => j.updated_at)) ?? record.updatedAt ?? null;

  return {
    ...record,
    serviceName: jobs[0].service_name || record.serviceName,
    files,
    pages: files.reduce((sum, f) => sum + f.pages, 0),
    copies: Math.max(1, Number(jobs[0].copies) || record.copies || 1),
    color: jobs[0].color || record.color,
    sides: jobs[0].sides || record.sides,
    note: note ? String(note) : record.note,
    estimate,
    status,
    submittedAt,
    printingAt,
    printedAt,
    doneAt,
    paidAmount,
    cleanupAt,
    updatedAt,
  };
}

export function updateSavedWithJobs(slug: string, printId: string, jobs: StatusJob[]): SavedPrint[] {
  const all = loadSavedPrints();
  const idx = all.findIndex((p) => p.slug === slug && p.printId === printId);
  if (idx < 0) return shopSavedPrints(slug);
  all[idx] = applyStatus(all[idx], jobs);
  writeSavedPrints(all);
  return all.filter((p) => p.slug === slug);
}

/** 404 from the status API means the shop cleaned the job up. Keep finished jobs as they were. */
export function markSavedGone(slug: string, printId: string): SavedPrint[] {
  const all = loadSavedPrints();
  const idx = all.findIndex((p) => p.slug === slug && p.printId === printId);
  if (idx >= 0 && all[idx].status !== 'gone' && all[idx].status !== 'done' && all[idx].status !== 'printed') {
    all[idx] = { ...all[idx], status: 'gone' };
    writeSavedPrints(all);
  }
  return all.filter((p) => p.slug === slug);
}

export async function refreshSavedPrint(slug: string, printId: string): Promise<SavedPrint[]> {
  try {
    const res = await fetch(`/api/public/${slug}/status/${encodeURIComponent(printId)}`);
    if (res.status === 404) return markSavedGone(slug, printId);
    if (!res.ok) return shopSavedPrints(slug);
    const data = (await res.json()) as { jobs?: StatusJob[] };
    if (!Array.isArray(data.jobs)) return shopSavedPrints(slug);
    return updateSavedWithJobs(slug, printId, data.jobs);
  } catch {
    return shopSavedPrints(slug);
  }
}

export async function refreshSavedPrints(slug: string): Promise<SavedPrint[]> {
  for (const rec of shopSavedPrints(slug).slice(0, 8)) {
    await refreshSavedPrint(slug, rec.printId);
  }
  return shopSavedPrints(slug);
}

/** Search an older Print ID on the server when this browser has no saved copy. */
export async function lookupPrint(
  shop: { slug: string; name: string },
  printId: string,
  showEstimate: boolean
): Promise<{ record: SavedPrint | null; list: SavedPrint[]; error?: 'notFound' | 'failed' }> {
  try {
    const res = await fetch(`/api/public/${shop.slug}/status/${encodeURIComponent(printId)}`);
    if (res.status === 404) return { record: null, list: shopSavedPrints(shop.slug), error: 'notFound' };
    if (!res.ok) return { record: null, list: shopSavedPrints(shop.slug), error: 'failed' };
    const data = (await res.json()) as { jobs?: StatusJob[] };
    const jobs = Array.isArray(data.jobs) ? data.jobs : [];
    if (jobs.length === 0) return { record: null, list: shopSavedPrints(shop.slug), error: 'notFound' };
    const base: SavedPrint = {
      printId,
      slug: shop.slug,
      shopName: shop.name,
      serviceName: jobs[0].service_name || 'Print',
      files: [],
      pages: 1,
      copies: 1,
      color: 'bw',
      sides: 'one',
      note: '',
      estimate: 0,
      showEstimate,
      status: 'new',
      submittedAt: Date.now(),
      printingAt: null,
      printedAt: null,
      doneAt: null,
      paidAmount: null,
      cleanupAt: null,
      updatedAt: null,
    };
    const record = applyStatus(base, jobs);
    const list = upsertSavedPrint(record);
    return { record, list };
  } catch {
    return { record: null, list: shopSavedPrints(shop.slug), error: 'failed' };
  }
}
