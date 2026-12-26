'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { fmtBytes, fmtDateTime, fmtTime, inr } from '@/lib/format';
import PhotoTool, { type PhotoSheetInfo } from './PhotoTool';
import {
  clearSavedPrints,
  lookupPrint,
  markSavedGone,
  refreshSavedPrint,
  refreshSavedPrints,
  shopSavedPrints,
  updateSavedWithJobs,
  upsertSavedPrint,
  type SavedPrint,
  type StatusJob,
} from '@/lib/customerHistory';

type Lang = 'en' | 'hi';

export type CustomerShop = {
  name: string;
  slug: string;
  phone: string;
  printer_status: 'ok' | 'busy' | 'off';
  printer_note: string | null;
  open_time: string;
  close_time: string;
};

export type CustomerService = {
  id: number;
  key: string;
  name: string;
  kind: string;
  unit: 'page' | 'sheet' | 'job';
  price_bw: number;
  price_color: number;
};

export type CustomerSettings = {
  default_copies: string;
  default_color: string;
  default_sides: string;
  cleanup_minutes: string;
  show_estimate: string;
};

export type CustomerGlobals = {
  feature_autocrop: boolean;
  feature_estimates: boolean;
};

type LiveJob = StatusJob;

const T = {
  printFiles: { en: 'Print files', hi: 'फाइल प्रिंट करें' },
  photoTool: { en: 'Passport photo', hi: 'पासपोर्ट फोटो' },
  privacy: { en: 'No app · No sign-up · No phone number', hi: 'न ऐप · न साइन-अप · न फोन नंबर' },
  stepOf: { en: 'Step {n} of 3', hi: 'कदम {n} / 3' },
  typeTitle: { en: 'What do you want to print?', hi: 'आप क्या प्रिंट करवाना चाहते हैं?' },
  typeHint: { en: 'Pick one job type to start.', hi: 'शुरू करने के लिए एक जॉब टाइप चुनें।' },
  perPage: { en: 'per page', hi: 'प्रति पेज' },
  perSheet: { en: 'per sheet', hi: 'प्रति शीट' },
  perJob: { en: 'per job', hi: 'प्रति जॉब' },
  rateAtCounter: { en: 'Rate at counter', hi: 'रेट काउंटर पर' },
  filesTitle: { en: 'Add your files', hi: 'अपनी फाइलें जोड़ें' },
  filesHint: { en: 'PDF, JPG or PNG. Up to 6 files, 25 MB each.', hi: 'PDF, JPG या PNG। 6 फाइल तक, हर एक 25 MB तक।' },
  chooseFiles: { en: 'Choose files', hi: 'फाइलें चुनें' },
  pickPhoto: { en: 'Choose photos', hi: 'फोटो चुनें' },
  takePhoto: { en: 'Take photo', hi: 'कैमरे से फोटो लें' },
  pickPdf: { en: 'Choose PDF', hi: 'PDF चुनें' },
  photoFormat: { en: 'JPG or PNG', hi: 'JPG या PNG' },
  pdfFormat: { en: 'PDF document', hi: 'PDF दस्तावेज़' },
  cameraHint: { en: 'For papers and cards', hi: 'कागज और कार्ड के लिए' },
  orDrop: { en: 'On a computer you can also drag files here.', hi: 'कंप्यूटर पर फाइलें यहाँ खींच भी सकते हैं।' },
  quickStart: { en: 'Quick start', hi: 'जल्दी शुरू करें' },
  quickHint: { en: 'Tap a common job. We set the right options for you.', hi: 'आम काम पर टैप करें। सही सेटिंग अपने आप लग जाएगी।' },
  psAadhaar: { en: 'Aadhaar card', hi: 'आधार कार्ड' },
  psId: { en: 'PAN / ID card', hi: 'पैन / आईडी कार्ड' },
  psNotes: { en: 'Notes / marksheet', hi: 'नोट्स / मार्कशीट' },
  psColour: { en: 'Colour print', hi: 'रंगीन प्रिंट' },
  psPassport: { en: 'Passport photo', hi: 'पासपोर्ट फोटो' },
  pdfPagesShort: { en: 'pages', hi: 'पेज' },
  payAtCounter: { en: 'Pay at the counter', hi: 'पेमेंट काउंटर पर' },
  copyId: { en: 'Copy Print ID', hi: 'प्रिंट आईडी कॉपी करें' },
  idCopied: { en: 'Print ID copied.', hi: 'प्रिंट आईडी कॉपी हो गई।' },
  whatsappShop: { en: 'Ask the shop on WhatsApp', hi: 'दुकान से WhatsApp पर पूछें' },
  dropHint: { en: 'Tap to choose files, or drop them here', hi: 'फाइलें चुनने के लिए टैप करें, या यहाँ छोड़ें' },
  pagesLabel: { en: 'Pages in each image', hi: 'हर इमेज में पेज' },
  pagesHint: { en: 'PDF page counts are read automatically.', hi: 'PDF के पेज अपने आप गिने जाते हैं।' },
  remove: { en: 'Remove', hi: 'हटाएँ' },
  back: { en: 'Back', hi: 'पीछे' },
  next: { en: 'Next', hi: 'आगे' },
  optionsTitle: { en: 'Print options', hi: 'प्रिंट विकल्प' },
  copies: { en: 'Copies', hi: 'कॉपी' },
  colour: { en: 'Colour', hi: 'रंग' },
  bw: { en: 'B/W', hi: 'B/W' },
  colourOpt: { en: 'Colour', hi: 'रंगीन' },
  sides: { en: 'Sides', hi: 'साइड' },
  oneSide: { en: 'One side', hi: 'एक तरफ' },
  bothSides: { en: 'Both sides', hi: 'दोनों तरफ' },
  cleanup: { en: 'Auto-delete my files after', hi: 'मेरी फाइलें इतने समय बाद हट जाएँ' },
  minutes: { en: 'min', hi: 'मिनट' },
  note: { en: 'Note for the shop (optional)', hi: 'दुकान के लिए नोट (वैकल्पिक)' },
  paymentLabel: { en: 'Payment', hi: 'पेमेंट' },
  notePlaceholder: { en: 'e.g. Print page 2 only', hi: 'जैसे: सिर्फ पेज 2 प्रिंट करें' },
  checkTitle: { en: 'Check before you send', hi: 'भेजने से पहले जाँचें' },
  checkHint: { en: 'Make sure the document and the settings are right.', hi: 'पक्का करें कि दस्तावेज़ और सेटिंग सही हैं।' },
  jobTypeLabel: { en: 'Job type', hi: 'जॉब टाइप' },
  pagesShort: { en: 'Pages per copy', hi: 'हर कॉपी में पेज' },
  noteNone: { en: 'No note', hi: 'कोई नोट नहीं' },
  openFile: { en: 'Open file', hi: 'फाइल खोलें' },
  estimate: { en: 'Estimated price', hi: 'अनुमानित कीमत' },
  estimateNote: { en: 'Pay at the counter. Final price may change there.', hi: 'पेमेंट काउंटर पर करें। असली कीमत वहीं बदल सकती है।' },
  estimateOff: { en: 'The price will be told at the counter.', hi: 'कीमत काउंटर पर बताई जाएगी।' },
  submit: { en: 'Send to shop', hi: 'दुकान को भेजें' },
  submitting: { en: 'Sending…', hi: 'भेज रहे हैं…' },
  successTitle: { en: 'Your job is with the shop.', hi: 'आपका काम दुकान को मिल गया।' },
  successShow: { en: 'Show this Print ID at the counter', hi: 'काउंटर पर यह प्रिंट आईडी दिखाएँ' },
  successNote: { en: 'Keep this page open. The status updates live.', hi: 'यह पेज खुला रखें। स्थिति अपने आप बदलती रहेगी।' },
  another: { en: 'Send another file', hi: 'दूसरी फाइल भेजें' },
  printIdLabel: { en: 'PRINT ID', hi: 'प्रिंट आईडी' },
  statusNew: { en: 'Waiting for the shop', hi: 'दुकान के लिए इंतज़ार' },
  statusPrinting: { en: 'Printing now', hi: 'प्रिंट हो रहा है' },
  statusPrinted: { en: 'Printed · collect at counter', hi: 'प्रिंट हो गया · काउंटर से लें' },
  statusDone: { en: 'Done', hi: 'पूरा हुआ' },
  statusProblem: { en: 'Shop flagged a problem · please check at the counter', hi: 'दुकान ने दिक्कत बताई · काउंटर पर पूछें' },
  gone: { en: 'This Print ID is no longer available. The files were cleaned up.', hi: 'यह प्रिंट आईडी अब उपलब्ध नहीं है। फाइलें हट गई हैं।' },
  jobsLive: { en: 'Live status', hi: 'लाइव स्थिति' },
  printerOff: { en: 'The shop printer is off right now. You can still send — the job will wait in the queue.', hi: 'दुकान का प्रिंटर अभी बंद है। आप फिर भी भेज सकते हैं — जॉब कतार में रहेगा।' },
  printerBusy: { en: 'The shop is busy right now. Your job will be printed in turn.', hi: 'दुकान अभी व्यस्त है। आपका जॉब बारी आने पर प्रिंट होगा।' },
  tooMany: { en: 'You can send up to 6 files at a time.', hi: 'एक बार में 6 फाइल तक भेज सकते हैं।' },
  badFile: { en: 'is not a PDF or image.', hi: 'PDF या इमेज नहीं है।' },
  bigFile: { en: 'is larger than 25 MB.', hi: '25 MB से बड़ी है।' },
  noFiles: { en: 'Add at least one file.', hi: 'कम से कम एक फाइल जोड़ें।' },
  photoInstead: { en: 'Have a passport photo? Use the auto-crop tool', hi: 'पासपोर्ट फोटो है? ऑटो-क्रॉप टूल इस्तेमाल करें' },
  photoHeading: { en: 'Passport & ID photos', hi: 'पासपोर्ट और आईडी फोटो' },
  poweredBy: { en: 'Powered by Print Mitra', hi: 'Print Mitra द्वारा संचालित' },
  estShort: { en: 'Est.', hi: 'अनुमान' },
  noServices: { en: 'This shop has not switched on any job type yet.', hi: 'इस दुकान ने अभी कोई जॉब टाइप चालू नहीं किया है।' },
  closedTitle: { en: 'This shop is not taking online jobs right now.', hi: 'यह दुकान अभी ऑनलाइन जॉब नहीं ले रही।' },
  oldQrTitle: { en: 'This QR is old.', hi: 'यह QR पुराना है।' },
  oldQrBody: { en: 'Ask the shop for the new QR poster, or open the current shop page:', hi: 'दुकान से नया QR पोस्टर माँगें, या मौजूदा शॉप पेज खोलें:' },
  myPrints: { en: 'My prints', hi: 'मेरे प्रिंट' },
  myPrintsHint: { en: 'Saved in this browser. Tap a print or search its Print ID.', hi: 'इसी ब्राउज़र में सेव। प्रिंट पर टैप करें या प्रिंट आईडी खोजें।' },
  myPrintsEmpty: { en: 'No saved prints in this browser yet.', hi: 'इस ब्राउज़र में अभी कोई सेव प्रिंट नहीं है।' },
  printIdPlaceholder: { en: 'Print ID', hi: 'प्रिंट आईडी' },
  search: { en: 'Search', hi: 'खोजें' },
  searching: { en: 'Searching…', hi: 'खोज रहे हैं…' },
  clearHistory: { en: 'Clear', hi: 'हटाएँ' },
  clearHistoryConfirm: { en: 'Remove all saved prints from this browser?', hi: 'इस ब्राउज़र से सभी सेव प्रिंट हटाएँ?' },
  showAll: { en: 'Show all', hi: 'सभी दिखाएँ' },
  showLess: { en: 'Show less', hi: 'कम दिखाएँ' },
  noLocalMatch: { en: 'No saved print matches this ID. Tap Search to look it up.', hi: 'इस आईडी से कोई सेव प्रिंट नहीं मिला। खोजें पर टैप करें।' },
  printNotFound: { en: 'No print found for this Print ID at this shop. Check the ID and try again.', hi: 'इस दुकान पर यह प्रिंट आईडी नहीं मिली। आईडी जाँचकर फिर कोशिश करें।' },
  invalidPrintId: { en: 'Enter the full Print ID (6 letters/numbers).', hi: 'पूरी प्रिंट आईडी डालें (6 अक्षर/नंबर)।' },
  searchFailed: { en: 'Could not search right now. Check your internet and try again.', hi: 'अभी खोज नहीं हो सकी। इंटरनेट जाँचकर फिर कोशिश करें।' },
  openMyPrints: { en: 'My prints', hi: 'मेरे प्रिंट' },
  printDetails: { en: 'Print details', hi: 'प्रिंट की जानकारी' },
  statusShortNew: { en: 'In queue', hi: 'कतार में' },
  statusShortPrinting: { en: 'Printing', hi: 'प्रिंट हो रहा' },
  statusShortPrinted: { en: 'Printed', hi: 'प्रिंट हुआ' },
  statusShortDone: { en: 'Done', hi: 'पूरा' },
  statusShortProblem: { en: 'Problem', hi: 'दिक्कत' },
  statusShortGone: { en: 'Cleared', hi: 'हट गया' },
  detailNew: { en: 'Sent to the shop. Waiting in the queue.', hi: 'दुकान को भेज दिया। कतार में इंतज़ार है।' },
  detailPrinting: { en: 'The shop is printing your job now.', hi: 'दुकान अभी आपका काम प्रिंट कर रही है।' },
  detailPrinted: { en: 'Printed. Collect it at the counter and pay there.', hi: 'प्रिंट हो गया। काउंटर से लें और वहीं पेमेंट करें।' },
  detailDone: { en: 'Done. Payment is settled.', hi: 'काम पूरा हुआ। पेमेंट हो गया।' },
  detailGone: { en: 'The file was cleaned up from the shop. These saved details stay in your browser.', hi: 'फाइल दुकान से हट गई है। ये जानकारी आपके ब्राउज़र में सेव रहती है।' },
  detailRunning: { en: 'In progress', hi: 'चल रहा है' },
  detailOnHold: { en: 'On hold', hi: 'रुका हुआ' },
  detailInQueue: { en: 'In queue', hi: 'कतार में' },
  filesLabel: { en: 'Files', hi: 'फाइलें' },
  noteLabel: { en: 'Note', hi: 'नोट' },
  paidLabel: { en: 'Paid', hi: 'चुकाया' },
  notRecorded: { en: 'Not recorded', hi: 'दर्ज नहीं' },
  timeTakenLabel: { en: 'Time taken', hi: 'लगा समय' },
  sentLabel: { en: 'Sent', hi: 'भेजा' },
  printStartLabel: { en: 'Printing started', hi: 'प्रिंट शुरू' },
  printedLabel: { en: 'Printed', hi: 'प्रिंट हुआ' },
  doneLabel: { en: 'Done', hi: 'पूरा हुआ' },
  savedLocallyNote: { en: 'Saved in this browser only. It is not on the internet.', hi: 'सिर्फ इसी ब्राउज़र में सेव है। इंटरनेट पर नहीं।' },
  close: { en: 'Close', hi: 'बंद करें' },
  job: { en: 'job', hi: 'जॉब' },
  jobs: { en: 'jobs', hi: 'जॉब' },
} as const;

function tx(key: keyof typeof T, lang: Lang): string {
  return T[key][lang];
}

function priceLine(s: CustomerService, lang: Lang, show: boolean): string {
  if (!show) return tx('rateAtCounter', lang);
  if (s.unit === 'page') return `${inr(s.price_bw)} B/W · ${inr(s.price_color)} colour ${tx('perPage', lang)}`;
  if (s.unit === 'sheet') return `${inr(Math.max(s.price_bw, s.price_color))} ${tx('perSheet', lang)}`;
  return `${inr(Math.max(s.price_bw, s.price_color))} ${tx('perJob', lang)}`;
}

function estimateFor(service: CustomerService, pages: number, copies: number, color: string): number {
  const unit = color === 'color' ? service.price_color : service.price_bw;
  const p = Math.max(1, pages || 1);
  const c = Math.max(1, copies || 1);
  const total = service.unit === 'page' ? unit * p * c : unit * c;
  return Math.round(total * 100) / 100;
}

function statusMeta(p: SavedPrint, lang: Lang): { label: string; cls: string } {
  switch (p.status) {
    case 'problem':
      return { label: tx('statusShortProblem', lang), cls: 'tag tag-red' };
    case 'printing':
      return { label: tx('statusShortPrinting', lang), cls: 'tag tag-ink' };
    case 'printed':
      return { label: tx('statusShortPrinted', lang), cls: 'tag tag-green' };
    case 'done':
      return { label: tx('statusShortDone', lang), cls: 'tag tag-soft' };
    case 'gone':
      return { label: tx('statusShortGone', lang), cls: 'tag tag-soft' };
    default:
      return { label: tx('statusShortNew', lang), cls: 'tag tag-yellow' };
  }
}

function fmtDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  if (total < 60) return `${total} sec`;
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  if (mins < 60) return secs ? `${mins} min ${secs} sec` : `${mins} min`;
  return `${Math.floor(mins / 60)} hr ${mins % 60} min`;
}

export default function CustomerPage({
  shop,
  services,
  settings,
  globals,
}: {
  shop: CustomerShop;
  services: CustomerService[];
  settings: CustomerSettings;
  globals: CustomerGlobals;
}) {
  const [lang, setLang] = useState<Lang>('en');
  const [mode, setMode] = useState<'print' | 'photo'>('print');
  const [step, setStep] = useState<'type' | 'files' | 'options' | 'success'>('type');
  const [serviceKey, setServiceKey] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [pages, setPages] = useState(1);
  const [copies, setCopies] = useState(Math.max(1, Number(settings.default_copies) || 1));
  const [color, setColor] = useState(settings.default_color === 'color' ? 'color' : 'bw');
  const [sides, setSides] = useState(settings.default_sides === 'both' ? 'both' : 'one');
  const [cleanup, setCleanup] = useState(Number(settings.cleanup_minutes) || 30);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [previews, setPreviews] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);

  const [printId, setPrintId] = useState('');
  const [liveJobs, setLiveJobs] = useState<LiveJob[]>([]);
  const [gone, setGone] = useState(false);
  const [submittedAt, setSubmittedAt] = useState<number>(0);
  const [pdfPages, setPdfPages] = useState<Record<string, number>>({});

  const [savedPrints, setSavedPrints] = useState<SavedPrint[]>([]);
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [searchBusy, setSearchBusy] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [showAllSaved, setShowAllSaved] = useState(false);

  const passportService = useMemo(() => services.find((s) => s.kind === 'passport'), [services]);
  const canPhoto = globals.feature_autocrop && !!passportService;
  const showEstimate = globals.feature_estimates && settings.show_estimate === '1';

  const waLink = useMemo(() => {
    const digits = (shop.phone || '').replace(/\D/g, '');
    if (digits.length < 10) return '';
    const text = `Hi ${shop.name}, I have a question about my print job${printId ? ` (Print ID ${printId})` : ''}.`;
    return `https://wa.me/91${digits.slice(-10)}?text=${encodeURIComponent(text)}`;
  }, [shop.phone, shop.name, printId]);

  useEffect(() => {
    const nav = typeof navigator !== 'undefined' ? navigator.language || '' : '';
    if (nav.toLowerCase().startsWith('hi')) setLang('hi');
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const id = setTimeout(() => setToastMsg(''), 2800);
    return () => clearTimeout(id);
  }, [toastMsg]);

  // local previews for the selected files (used before submit)
  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [files]);

  // saved print history lives in this browser; refresh statuses on open and when the tab comes back
  useEffect(() => {
    setSavedPrints(shopSavedPrints(shop.slug));
    let cancelled = false;
    const runRefresh = async () => {
      const list = await refreshSavedPrints(shop.slug);
      if (!cancelled) setSavedPrints(list);
    };
    const timer = setTimeout(runRefresh, 300);
    const onFocus = () => {
      void runRefresh();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [shop.slug]);

  const hasActiveSaved = savedPrints.some((p) => p.status === 'new' || p.status === 'printing' || p.status === 'printed' || p.status === 'problem');

  useEffect(() => {
    if (step !== 'type' || !hasActiveSaved) return;
    const id = setInterval(async () => {
      const list = await refreshSavedPrints(shop.slug);
      setSavedPrints(list);
    }, 7000);
    return () => clearInterval(id);
  }, [step, hasActiveSaved, shop.slug]);

  const cleanupOptions = useMemo(() => {
    const opts = new Set<number>([15, 30, 60, 120]);
    opts.add(Number(settings.cleanup_minutes) || 30);
    return Array.from(opts).sort((a, b) => a - b);
  }, [settings.cleanup_minutes]);

  const service = services.find((s) => s.key === serviceKey) || null;

  type Preset = {
    id: string;
    label: string;
    service: CustomerService;
    color: 'bw' | 'color';
    sides: 'one' | 'both';
    photo?: boolean;
  };
  const presets = useMemo<Preset[]>(() => {
    const xerox = services.find((s) => s.key === 'xerox') || services.find((s) => s.kind === 'xerox');
    const aadhaar = services.find((s) => s.key === 'aadhaar') || services.find((s) => s.kind === 'aadhaar');
    const idcard = services.find((s) => s.key === 'idcard') || services.find((s) => s.kind === 'idcard');
    const passport = passportService;
    const list: Preset[] = [];
    if (aadhaar) list.push({ id: 'aadhaar', label: tx('psAadhaar', lang), service: aadhaar, color: 'bw', sides: 'one' });
    if (idcard) list.push({ id: 'id', label: tx('psId', lang), service: idcard, color: 'bw', sides: 'one' });
    if (xerox) {
      list.push({ id: 'notes', label: tx('psNotes', lang), service: xerox, color: 'bw', sides: 'one' });
      list.push({ id: 'colour', label: tx('psColour', lang), service: xerox, color: 'color', sides: 'one' });
    }
    if (passport) list.push({ id: 'passport', label: tx('psPassport', lang), service: passport, color: 'bw', sides: 'one', photo: true });
    return list;
  }, [services, passportService, lang]);

  function applyPreset(p: Preset) {
    setError('');
    setServiceKey(p.service.key);
    setColor(p.color);
    setSides(p.sides);
    setCopies(1);
    if (p.photo && canPhoto) {
      setMode('photo');
      return;
    }
    setStep('files');
  }

  function goBackStep() {
    if (busy) return;
    if (step === 'options') setStep('files');
    else if (step === 'files') setStep('type');
  }

  function goNextStep() {
    if (step === 'files') {
      if (files.length === 0) {
        setError(tx('noFiles', lang));
        return;
      }
      setError('');
      setStep('options');
    }
  }

  async function copyPrintId() {
    try {
      await navigator.clipboard.writeText(printId);
      setToastMsg(tx('idCopied', lang));
    } catch {
      setToastMsg(printId);
    }
  }

  // live status polling after submit
  useEffect(() => {
    if (step !== 'success' || !printId) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/public/${shop.slug}/status/${printId}`);
        if (res.status === 404) {
          if (!cancelled) {
            setGone(true);
            setSavedPrints(markSavedGone(shop.slug, printId));
          }
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as { jobs: LiveJob[] };
        if (!cancelled) {
          setLiveJobs(data.jobs || []);
          setGone(false);
          setSavedPrints(updateSavedWithJobs(shop.slug, printId, data.jobs || []));
        }
      } catch {
        // ignore network blips
      }
    };
    poll();
    const id = setInterval(poll, 2000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [step, printId, shop.slug]);

  function addFiles(list: FileList | null) {
    if (!list) return;
    setError('');
    const incoming = Array.from(list);
    const next = [...files];
    for (const f of incoming) {
      const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
      const isImage = f.type.startsWith('image/');
      if (!isPdf && !isImage) {
        setError(`${f.name} ${tx('badFile', lang)}`);
        continue;
      }
      if (f.size > 25 * 1024 * 1024) {
        setError(`${f.name} ${tx('bigFile', lang)}`);
        continue;
      }
      if (next.length >= 6) {
        setError(tx('tooMany', lang));
        break;
      }
      if (next.some((n) => n.name === f.name && n.size === f.size)) continue;
      next.push(f);
    }
    setFiles(next);
  }

  // count PDF pages in the browser so the estimate matches the shop's job cards
  useEffect(() => {
    let cancelled = false;
    const missing = files.filter((f) => {
      const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
      return isPdf && pdfPages[`${f.name}:${f.size}`] === undefined;
    });
    if (missing.length === 0) return;
    (async () => {
      const updates: Record<string, number> = {};
      for (const f of missing) {
        try {
          const text = await f.slice(0, 2_000_000).text();
          const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
          updates[`${f.name}:${f.size}`] = matches && matches.length > 0 ? matches.length : 1;
        } catch {
          updates[`${f.name}:${f.size}`] = 1;
        }
      }
      if (!cancelled) setPdfPages((prev) => ({ ...prev, ...updates }));
    })();
    return () => {
      cancelled = true;
    };
  }, [files, pdfPages]);

  const totalPages = files.length
    ? files.reduce((sum, f) => {
        const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
        return sum + (isPdf ? pdfPages[`${f.name}:${f.size}`] ?? 1 : pages);
      }, 0)
    : pages;
  const est = service ? estimateFor(service, totalPages, copies, color) : 0;

  async function submit() {
    if (!service) return;
    if (files.length === 0) {
      setError(tx('noFiles', lang));
      return;
    }
    setError('');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('service_key', service.key);
      fd.append('copies', String(copies));
      fd.append('color', color);
      fd.append('sides', sides);
      fd.append('cleanup_minutes', String(cleanup));
      fd.append('pages', String(pages));
      if (note.trim()) fd.append('note', note.trim());
      for (const f of files) fd.append('files', f);
      const res = await fetch(`/api/public/${shop.slug}/jobs`, { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Upload failed. Please try again.');
      const nowMs = Date.now();
      const respJobs = (Array.isArray(data.jobs) ? data.jobs : []) as Array<{ fileName?: string; pages?: number; copies?: number; estimate?: number }>;
      const savedFiles = (respJobs.length ? respJobs : files.map((f) => ({ fileName: f.name, pages, copies, estimate: 0 }))).map((j, i) => ({
        name: String(j.fileName || files[i]?.name || 'file'),
        pages: Math.max(1, Number(j.pages) || 1),
        copies: Math.max(1, Number(j.copies) || copies),
        estimate: Number(j.estimate) || 0,
      }));
      const savedEstimate = respJobs.length ? respJobs.reduce((sum, j) => sum + (Number(j.estimate) || 0), 0) : est;
      upsertSavedPrint({
        printId: data.printId,
        slug: shop.slug,
        shopName: shop.name,
        serviceName: service.name,
        files: savedFiles,
        pages: totalPages,
        copies,
        color,
        sides,
        note: note.trim(),
        estimate: savedEstimate,
        showEstimate,
        status: 'new',
        submittedAt: nowMs,
        printingAt: null,
        printedAt: null,
        doneAt: null,
        paidAmount: null,
        cleanupAt: null,
        updatedAt: null,
      });
      setSavedPrints(shopSavedPrints(shop.slug));
      setPrintId(data.printId);
      setLiveJobs([]);
      setGone(false);
      setSubmittedAt(nowMs);
      setHistoryError('');
      setStep('success');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function resetFlow() {
    setStep('type');
    setMode('print');
    setServiceKey('');
    setFiles([]);
    setPages(1);
    setCopies(Math.max(1, Number(settings.default_copies) || 1));
    setColor(settings.default_color === 'color' ? 'color' : 'bw');
    setSides(settings.default_sides === 'both' ? 'both' : 'one');
    setCleanup(Number(settings.cleanup_minutes) || 30);
    setNote('');
    setError('');
    setPrintId('');
    setLiveJobs([]);
    setGone(false);
  }

  function onPhotoSent(id: string, count: number, info?: PhotoSheetInfo) {
    const nowMs = Date.now();
    upsertSavedPrint({
      printId: id,
      slug: shop.slug,
      shopName: shop.name,
      serviceName: passportService?.name || 'Passport photo sheet',
      files: [{ name: info?.fileName || 'photo-sheet.png', pages: 1, copies: 1, estimate: info?.estimate || 0 }],
      pages: 1,
      copies: 1,
      color: 'color',
      sides: 'one',
      note: info?.note || '',
      estimate: info?.estimate || 0,
      showEstimate,
      status: 'new',
      submittedAt: nowMs,
      printingAt: null,
      printedAt: null,
      doneAt: null,
      paidAmount: null,
      cleanupAt: null,
      updatedAt: null,
    });
    setSavedPrints(shopSavedPrints(shop.slug));
    setPrintId(id);
    setLiveJobs([]);
    setGone(false);
    setSubmittedAt(nowMs);
    setHistoryError('');
    setStep('success');
    setToastMsg(`${count} ${count === 1 ? tx('job', lang) : tx('jobs', lang)} sent.`);
  }

  function openSavedPrint(pid: string) {
    setDetailId(pid);
    setHistoryError('');
    void refreshSavedPrint(shop.slug, pid).then(setSavedPrints);
  }

  function openMyPrints(pid?: string) {
    resetFlow();
    setHistoryQuery(pid || '');
    setHistoryError('');
    setShowAllSaved(false);
    if (pid) openSavedPrint(pid);
  }

  async function runSearch(e?: FormEvent) {
    e?.preventDefault();
    const q = historyQuery.trim().toUpperCase();
    setHistoryError('');
    if (!q) {
      setShowAllSaved(false);
      return;
    }
    const exact = savedPrints.find((p) => p.printId === q);
    if (exact) {
      openSavedPrint(exact.printId);
      return;
    }
    const matches = savedPrints.filter((p) => p.printId.includes(q));
    if (matches.length === 1) {
      openSavedPrint(matches[0].printId);
      return;
    }
    if (matches.length > 1) return;
    if (q.length < 4) {
      setHistoryError(tx('invalidPrintId', lang));
      return;
    }
    setSearchBusy(true);
    try {
      const result = await lookupPrint({ slug: shop.slug, name: shop.name }, q, showEstimate);
      setSavedPrints(result.list);
      if (result.record) {
        setDetailId(result.record.printId);
      } else {
        setHistoryError(result.error === 'notFound' ? tx('printNotFound', lang) : tx('searchFailed', lang));
      }
    } finally {
      setSearchBusy(false);
    }
  }

  function clearHistory() {
    if (!window.confirm(tx('clearHistoryConfirm', lang))) return;
    setSavedPrints(clearSavedPrints(shop.slug));
    setHistoryQuery('');
    setHistoryError('');
    setShowAllSaved(false);
    setDetailId(null);
  }

  const stepIndex = step === 'type' ? 0 : step === 'files' ? 1 : 2;
  const isSuccess = step === 'success';
  const historyQ = historyQuery.trim();
  const matchedSaved = historyQ ? savedPrints.filter((p) => p.printId.includes(historyQ)) : savedPrints;
  const visibleSaved = historyQ || showAllSaved ? matchedSaved : matchedSaved.slice(0, 3);
  const detailRec = detailId ? savedPrints.find((p) => p.printId === detailId) || null : null;
  let detailTag: { label: string; cls: string } | null = null;
  let detailText = '';
  let detailTime = '';
  if (detailRec) {
    detailTag = statusMeta(detailRec, lang);
    detailText =
      detailRec.status === 'problem'
        ? tx('statusProblem', lang)
        : detailRec.status === 'new'
          ? tx('detailNew', lang)
          : detailRec.status === 'printing'
            ? tx('detailPrinting', lang)
            : detailRec.status === 'printed'
              ? tx('detailPrinted', lang)
              : detailRec.status === 'done'
                ? tx('detailDone', lang)
                : tx('detailGone', lang);
    if (detailRec.doneAt) detailTime = fmtDuration(detailRec.doneAt - detailRec.submittedAt);
    else if (detailRec.printedAt) detailTime = fmtDuration(detailRec.printedAt - detailRec.submittedAt);
    else if (detailRec.status === 'printing')
      detailTime = `${tx('detailRunning', lang)}${detailRec.printingAt ? ` · ${fmtDuration(Date.now() - detailRec.printingAt)}` : ''}`;
    else if (detailRec.status === 'problem') detailTime = tx('detailOnHold', lang);
    else if (detailRec.status === 'gone') detailTime = '—';
    else detailTime = tx('detailInQueue', lang);
  }

  return (
    <div className="cust-page">
      <header className="cust-top">
        <div className="wrap cust-top-in">
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="cust-shopname truncate">{shop.name}</div>
            <div className="cust-sub">
              {lang === 'hi' ? `${shop.open_time}–${shop.close_time} खुला` : `Open ${shop.open_time}–${shop.close_time}`} · {tx('privacy', lang)}
            </div>
          </div>
          <div className="l-lang" role="group" aria-label="Language">
            <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
              EN
            </button>
            <button type="button" aria-pressed={lang === 'hi'} onClick={() => setLang('hi')}>
              हिं
            </button>
          </div>
        </div>
      </header>

      <main className="cust-body" style={{ paddingLeft: 16, paddingRight: 16 }}>
        {shop.printer_status !== 'ok' && !isSuccess && (
          <div className={`banner ${shop.printer_status === 'off' ? 'banner-red' : 'banner-yellow'}`}>
            <span className="grow">{shop.printer_status === 'off' ? tx('printerOff', lang) : tx('printerBusy', lang)}</span>
          </div>
        )}

        {services.length === 0 ? (
          <div className="empty">
            <div className="big">{tx('noServices', lang)}</div>
          </div>
        ) : isSuccess ? (
          /* ---------- success view ---------- */
          <div className="stack" style={{ gap: 18 }}>
            <div className="print-id-box">
              <div className="eyebrow">{tx('printIdLabel', lang)}</div>
              <div className="print-id">{printId}</div>
              <div style={{ fontWeight: 700, marginTop: 4 }}>{tx('successShow', lang)}</div>
              <div className="hint" style={{ marginTop: 6 }}>
                {tx('successNote', lang)}
                {submittedAt ? ` · ${fmtTime(new Date(submittedAt).toISOString())}` : ''}
              </div>
              <div className="row row-wrap" style={{ marginTop: 12, justifyContent: 'center' }}>
                <button type="button" className="btn btn-sm" onClick={copyPrintId}>
                  {tx('copyId', lang)}
                </button>
                <button type="button" className="btn btn-sm" onClick={() => openMyPrints(printId)}>
                  {tx('openMyPrints', lang)}
                </button>
              </div>
              <div className="hint" style={{ marginTop: 8 }}>{tx('savedLocallyNote', lang)}</div>
            </div>

            <section className="panel card-pad">
              <h2 className="h3" style={{ marginBottom: 12 }}>{tx('jobsLive', lang)}</h2>
              {gone ? (
                <p className="hint">{tx('gone', lang)}</p>
              ) : liveJobs.length === 0 ? (
                <p className="hint">{lang === 'hi' ? 'जॉब दुकान की स्क्रीन पर पहुँच रहा है…' : 'Your job is reaching the shop screen…'}</p>
              ) : (
                <div className="stack" style={{ gap: 10 }}>
                  {liveJobs.map((j) => {
                    const label = j.problem
                      ? tx('statusProblem', lang)
                      : j.status === 'new'
                        ? tx('statusNew', lang)
                        : j.status === 'printing'
                          ? tx('statusPrinting', lang)
                          : j.status === 'printed'
                            ? tx('statusPrinted', lang)
                            : tx('statusDone', lang);
                    const tagCls = j.problem || j.status === 'new' ? 'tag tag-yellow' : j.status === 'printing' ? 'tag tag-ink' : j.status === 'printed' ? 'tag tag-green' : 'tag tag-soft';
                    return (
                      <div key={j.id} className="spread" style={{ border: '1.5px solid var(--ink)', borderRadius: 10, padding: '11px 13px', background: j.problem ? '#fff8f6' : 'var(--card)' }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{j.file_name}</div>
                          <div className="hint">
                            {j.service_name} · {j.pages} {j.pages === 1 ? 'page' : 'pages'} × {j.copies} {j.copies === 1 ? 'copy' : 'copies'} · {j.color === 'color' ? tx('colourOpt', lang) : 'B/W'}
                            {showEstimate && j.price_estimate > 0 ? ` · ${tx('estShort', lang)} ${inr(j.price_estimate)}` : ''}
                          </div>
                        </div>
                        <span className={tagCls}>{label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="row row-wrap">
              <button type="button" className="btn btn-ink" onClick={resetFlow}>
                {tx('another', lang)}
              </button>
              {waLink && (
                <a className="btn" href={waLink} target="_blank" rel="noreferrer">
                  {tx('whatsappShop', lang)} ↗
                </a>
              )}
            </div>
          </div>
        ) : (
          /* ---------- flow ---------- */
          <>
            {canPhoto && (
              <div className="seg" role="group" aria-label="Mode" style={{ marginBottom: 18 }}>
                <button type="button" aria-pressed={mode === 'print'} onClick={() => setMode('print')}>
                  {tx('printFiles', lang)}
                </button>
                <button type="button" aria-pressed={mode === 'photo'} onClick={() => setMode('photo')}>
                  {tx('photoTool', lang)}
                </button>
              </div>
            )}

            {mode === 'photo' && passportService ? (
              <>
                <div className="stepper-head">
                  <h1 className="h2" style={{ fontSize: 26 }}>{tx('photoHeading', lang)}</h1>
                </div>
                <PhotoTool
                  slug={shop.slug}
                  serviceKey={passportService.key}
                  cleanupMinutes={cleanup}
                  lang={lang}
                  onSent={onPhotoSent}
                  toast={setToastMsg}
                />
              </>
            ) : (
              <>
                <div className="steps-bar" aria-hidden="true">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className={i <= stepIndex ? 'on' : ''} />
                  ))}
                </div>

                {step === 'type' && (
                  <section>
                    <div className="stepper-head">
                      <div>
                        <div className="n">{tx('stepOf', lang).replace('{n}', '1')}</div>
                        <h1 className="h2" style={{ fontSize: 26 }}>{tx('typeTitle', lang)}</h1>
                      </div>
                    </div>
                    <p className="hint" style={{ marginBottom: 14 }}>{tx('typeHint', lang)}</p>

                    <div className="my-prints">
                      <div className="my-prints-head">
                        <div>
                          <div className="eyebrow">{tx('myPrints', lang)}</div>
                          <div className="hint">{tx('myPrintsHint', lang)}</div>
                        </div>
                        {savedPrints.length > 0 && (
                          <button type="button" className="btn btn-sm" onClick={clearHistory}>
                            {tx('clearHistory', lang)}
                          </button>
                        )}
                      </div>
                      <form className="my-prints-search" onSubmit={runSearch}>
                        <input
                          className="input"
                          aria-label={tx('printIdPlaceholder', lang)}
                          placeholder={tx('printIdPlaceholder', lang)}
                          value={historyQuery}
                          onChange={(e) => {
                            setHistoryQuery(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12));
                            setHistoryError('');
                          }}
                          maxLength={12}
                          autoComplete="off"
                          autoCapitalize="characters"
                          spellCheck={false}
                        />
                        <button type="submit" className="btn btn-ink btn-sm" disabled={searchBusy}>
                          {searchBusy ? tx('searching', lang) : tx('search', lang)}
                        </button>
                      </form>
                      {historyError && (
                        <div className="error-text" role="alert" style={{ marginTop: 8 }}>
                          {historyError}
                        </div>
                      )}
                      {savedPrints.length === 0 ? (
                        <div className="hint" style={{ marginTop: 8 }}>{tx('myPrintsEmpty', lang)}</div>
                      ) : visibleSaved.length > 0 ? (
                        <div className="my-prints-list">
                          {visibleSaved.map((p) => {
                            const meta = statusMeta(p, lang);
                            const savedAmount = p.showEstimate && p.estimate > 0 ? inr(p.estimate) : p.paidAmount && p.paidAmount > 0 ? inr(p.paidAmount) : '';
                            const sub = `${fmtDateTime(new Date(p.submittedAt).toISOString())}${savedAmount ? ` · ${savedAmount}` : ''}`;
                            return (
                              <button type="button" key={p.printId} className="saved-print" onClick={() => openSavedPrint(p.printId)}>
                                <span className="sp-mono">{p.printId}</span>
                                <span className="sp-txt">
                                  <span className="sp-name">{p.files.map((f) => f.name).join(', ') || p.serviceName}</span>
                                  <span className="hint">{sub}</span>
                                </span>
                                <span className={meta.cls}>{meta.label}</span>
                              </button>
                            );
                          })}
                          {!historyQ && matchedSaved.length > 3 && (
                            <button type="button" className="btn btn-sm my-prints-more" onClick={() => setShowAllSaved((v) => !v)}>
                              {showAllSaved ? tx('showLess', lang) : `${tx('showAll', lang)} (${matchedSaved.length})`}
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="hint" style={{ marginTop: 8 }}>{tx('noLocalMatch', lang)}</div>
                      )}
                    </div>

                    {presets.length > 0 && (
                      <div className="quick-box">
                        <div className="eyebrow">{tx('quickStart', lang)}</div>
                        <div className="hint" style={{ marginBottom: 10 }}>{tx('quickHint', lang)}</div>
                        <div className="quick-grid">
                          {presets.map((p) => (
                            <button key={p.id} type="button" className="quick-chip" onClick={() => applyPreset(p)}>
                              <span className="qc-t">{p.label}</span>
                              <span className="qc-d">{p.service.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="choice-grid">
                      {services.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          className="choice"
                          aria-pressed={serviceKey === s.key}
                          onClick={() => {
                            setServiceKey(s.key);
                            setStep('files');
                            setError('');
                          }}
                        >
                          <span className="t">{s.name}</span>
                          <span className="d">
                            {s.kind === 'passport'
                              ? lang === 'hi'
                                ? 'ऑटो-क्रॉप टूल उपलब्ध'
                                : 'Auto-crop photo tool available'
                              : s.unit === 'page'
                                ? lang === 'hi'
                                  ? 'प्रति पेज हिसाब'
                                  : 'Priced per page'
                                : s.unit === 'sheet'
                                  ? lang === 'hi'
                                    ? 'प्रति शीट हिसाब'
                                    : 'Priced per sheet'
                                  : lang === 'hi'
                                    ? 'प्रति जॉब हिसाब'
                                    : 'Priced per job'}
                          </span>
                          <span className="p">{priceLine(s, lang, showEstimate)}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {step === 'files' && service && (
                  <section>
                    <div className="stepper-head">
                      <div>
                        <div className="n">{tx('stepOf', lang).replace('{n}', '2')}</div>
                        <h1 className="h2" style={{ fontSize: 26 }}>{tx('filesTitle', lang)}</h1>
                      </div>
                      <span className="tag tag-yellow">{service.name}</span>
                    </div>
                    <p className="hint" style={{ marginBottom: 14 }}>{tx('filesHint', lang)}</p>

                    {canPhoto && service.kind === 'passport' && (
                      <div className="banner banner-yellow">
                        <span className="grow">{tx('photoInstead', lang)}</span>
                        <button type="button" className="btn btn-sm btn-ink" onClick={() => setMode('photo')}>
                          {tx('photoTool', lang)}
                        </button>
                      </div>
                    )}

                    <div className="upload-actions">
                      <label htmlFor="cust-files-photo" className="upload-btn">
                        <span className="upload-ico" aria-hidden="true">
                          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="4" width="18" height="16" rx="2" />
                            <circle cx="8.5" cy="9.5" r="1.5" />
                            <path d="m21 15-4.5-4.5L9 18" />
                          </svg>
                        </span>
                        <span className="upload-txt">
                          <span className="upload-t">{tx('pickPhoto', lang)}</span>
                          <span className="upload-d">{tx('photoFormat', lang)}</span>
                        </span>
                      </label>
                      <label htmlFor="cust-files-camera" className="upload-btn">
                        <span className="upload-ico" aria-hidden="true">
                          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
                            <circle cx="12" cy="13.5" r="3.5" />
                          </svg>
                        </span>
                        <span className="upload-txt">
                          <span className="upload-t">{tx('takePhoto', lang)}</span>
                          <span className="upload-d">{tx('cameraHint', lang)}</span>
                        </span>
                      </label>
                      <label htmlFor="cust-files-pdf" className="upload-btn">
                        <span className="upload-ico" aria-hidden="true">
                          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
                            <path d="M14 3v5h5" />
                            <path d="M9 13h6M9 17h4" />
                          </svg>
                        </span>
                        <span className="upload-txt">
                          <span className="upload-t">{tx('pickPdf', lang)}</span>
                          <span className="upload-d">{tx('pdfFormat', lang)}</span>
                        </span>
                      </label>
                    </div>
                    <input
                      id="cust-files-photo"
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only-input"
                      onChange={(e) => {
                        addFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                    <input
                      id="cust-files-camera"
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="sr-only-input"
                      onChange={(e) => {
                        addFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                    <input
                      id="cust-files-pdf"
                      type="file"
                      accept="application/pdf"
                      multiple
                      className="sr-only-input"
                      onChange={(e) => {
                        addFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                    <div
                      className={`drop drop-mini ${dragging ? 'drop-on' : ''}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragging(true);
                      }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragging(false);
                        addFiles(e.dataTransfer.files);
                      }}
                    >
                      <div className="hint">{tx('orDrop', lang)}</div>
                      <div className="hint" style={{ marginTop: 4 }}>{tx('filesHint', lang)}</div>
                    </div>

                    {files.length > 0 && (
                      <div className="file-preview-grid">
                        {files.map((f, i) => {
                          const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
                          const url = previews[i];
                          return (
                            <div className="file-preview" key={`${f.name}-${f.size}-${i}`}>
                              <div className="file-preview-view">
                                {isPdf ? (
                                  url ? (
                                    <iframe className="file-preview-frame" src={url} title={f.name} tabIndex={-1} />
                                  ) : (
                                    <div className="file-preview-pdf">
                                      <span className="tag tag-soft">PDF</span>
                                    </div>
                                  )
                                ) : url ? (
                                  <img className="file-preview-img" src={url} alt={f.name} />
                                ) : null}
                                {isPdf && url && (() => {
                                  const pc = pdfPages[`${f.name}:${f.size}`];
                                  return (
                                    <span className="file-preview-badge">
                                      PDF · {pc ?? '…'} {pc === 1 ? (lang === 'hi' ? 'पेज' : 'page') : tx('pdfPagesShort', lang)}
                                    </span>
                                  );
                                })()}
                              </div>
                              <div className="file-preview-meta">
                                <span className="grow truncate" title={f.name} style={{ fontWeight: 700 }}>{f.name}</span>
                                <span className="hint mono" style={{ fontSize: 12 }}>{fmtBytes(f.size)}</span>
                              </div>
                              <button
                                type="button"
                                className="btn btn-sm btn-ghost"
                                style={{ color: 'var(--red)', padding: '4px 8px' }}
                                onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                              >
                                {tx('remove', lang)}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {files.some((f) => !(f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))) && (
                      <div className="field" style={{ marginTop: 14, maxWidth: 220 }}>
                        <label htmlFor="cust-pages">{tx('pagesLabel', lang)}</label>
                        <input id="cust-pages" className="input" type="number" min={1} max={50} value={pages} onChange={(e) => setPages(Math.max(1, Math.min(50, parseInt(e.target.value, 10) || 1)))} />
                        <span className="hint">{tx('pagesHint', lang)}</span>
                      </div>
                    )}

                    {error && (
                      <div className="error-text" role="alert" style={{ marginTop: 10 }}>
                        {error}
                      </div>
                    )}

                    <div className="row row-wrap cust-step-actions" style={{ marginTop: 18 }}>
                      <button type="button" className="btn" onClick={goBackStep}>
                        ← {tx('back', lang)}
                      </button>
                      <button type="button" className="btn btn-ink" onClick={goNextStep}>
                        {tx('next', lang)} →
                      </button>
                    </div>
                  </section>
                )}

                {step === 'options' && service && (
                  <section>
                    <div className="stepper-head">
                      <div>
                        <div className="n">{tx('stepOf', lang).replace('{n}', '3')}</div>
                        <h1 className="h2" style={{ fontSize: 26 }}>{tx('optionsTitle', lang)}</h1>
                      </div>
                      <span className="tag tag-yellow">{service.name}</span>
                    </div>

                    <div className="check-card">
                      <div style={{ marginBottom: 12 }}>
                        <div className="eyebrow">{tx('checkTitle', lang)}</div>
                        <div className="hint">{tx('checkHint', lang)}</div>
                      </div>

                      <div className="check-files">
                        {files.map((f, i) => {
                          const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
                          const url = previews[i];
                          return (
                            <div className="check-file" key={`chk-${f.name}-${f.size}-${i}`}>
                              <div className="check-file-view">
                                {isPdf ? (
                                  url ? <iframe className="check-frame" src={url} title={f.name} /> : <span className="tag tag-soft">PDF</span>
                                ) : url ? (
                                  <img className="check-img" src={url} alt={f.name} />
                                ) : null}
                              </div>
                              <div className="check-file-name">{f.name}</div>
                              {url && (
                                <a href={url} target="_blank" rel="noreferrer" className="hint">
                                  {tx('openFile', lang)} ↗
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="check-specs">
                        <div className="check-spec">
                          <span className="check-k">{tx('jobTypeLabel', lang)}</span>
                          <span className="check-v">{service.name}</span>
                        </div>
                        <div className="check-spec">
                          <span className="check-k">{tx('pagesShort', lang)}</span>
                          <span className="check-v">{totalPages}</span>
                        </div>
                        <div className="check-spec">
                          <span className="check-k">{tx('copies', lang)}</span>
                          <span className="check-v">{copies}</span>
                        </div>
                        <div className="check-spec">
                          <span className="check-k">{tx('colour', lang)}</span>
                          <span className="check-v">{color === 'color' ? tx('colourOpt', lang) : tx('bw', lang)}</span>
                        </div>
                        <div className="check-spec">
                          <span className="check-k">{tx('sides', lang)}</span>
                          <span className="check-v">{sides === 'both' ? tx('bothSides', lang) : tx('oneSide', lang)}</span>
                        </div>
                        <div className="check-spec check-spec-wide">
                          <span className="check-k">{tx('note', lang)}</span>
                          <span className="check-v check-note">{note.trim() || tx('noteNone', lang)}</span>
                        </div>
                        <div className="check-spec check-spec-wide check-pay">
                          <span className="check-k">{tx('paymentLabel', lang)}</span>
                          <span className="check-v">{tx('payAtCounter', lang)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="panel card-pad stack" style={{ gap: 16 }}>
                      <div className="grid-2" style={{ gap: 14 }}>
                        <div className="field">
                          <label htmlFor="cust-copies">{tx('copies', lang)}</label>
                          <div className="row">
                            <button type="button" className="btn btn-sm" onClick={() => setCopies((c) => Math.max(1, c - 1))} aria-label="Fewer copies">
                              −
                            </button>
                            <input
                              id="cust-copies"
                              className="input"
                              style={{ width: 72, textAlign: 'center', fontWeight: 700 }}
                              type="number"
                              min={1}
                              max={50}
                              value={copies}
                              onChange={(e) => setCopies(Math.max(1, Math.min(50, parseInt(e.target.value, 10) || 1)))}
                            />
                            <button type="button" className="btn btn-sm" onClick={() => setCopies((c) => Math.min(50, c + 1))} aria-label="More copies">
                              +
                            </button>
                          </div>
                        </div>

                        <div className="field">
                          <span className="label">{tx('colour', lang)}</span>
                          <div className="seg" role="group" aria-label={tx('colour', lang)}>
                            <button type="button" aria-pressed={color === 'bw'} onClick={() => setColor('bw')}>
                              {tx('bw', lang)}
                            </button>
                            <button type="button" aria-pressed={color === 'color'} onClick={() => setColor('color')}>
                              {tx('colourOpt', lang)}
                            </button>
                          </div>
                        </div>

                        <div className="field">
                          <span className="label">{tx('sides', lang)}</span>
                          <div className="seg" role="group" aria-label={tx('sides', lang)}>
                            <button type="button" aria-pressed={sides === 'one'} onClick={() => setSides('one')}>
                              {tx('oneSide', lang)}
                            </button>
                            <button type="button" aria-pressed={sides === 'both'} onClick={() => setSides('both')}>
                              {tx('bothSides', lang)}
                            </button>
                          </div>
                        </div>

                        <div className="field">
                          <label htmlFor="cust-cleanup">{tx('cleanup', lang)}</label>
                          <select id="cust-cleanup" className="select" value={cleanup} onChange={(e) => setCleanup(Number(e.target.value))}>
                            {cleanupOptions.map((m) => (
                              <option key={m} value={m}>
                                {m} {tx('minutes', lang)}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="field">
                        <label htmlFor="cust-note">{tx('note', lang)}</label>
                        <input id="cust-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={tx('notePlaceholder', lang)} maxLength={300} />
                      </div>

                      <div className="hint">
                        {files.length} {lang === 'hi' ? 'फाइल' : files.length === 1 ? 'file' : 'files'}: {files.map((f) => f.name).join(', ')} · ≈ {totalPages} {totalPages === 1 ? (lang === 'hi' ? 'पेज' : 'page') : lang === 'hi' ? 'पेज' : 'pages'} {lang === 'hi' ? 'प्रति कॉपी' : 'per copy'}
                      </div>

                      {showEstimate && est > 0 ? (
                        <div className="estimate">
                          <div>
                            <div style={{ fontSize: 13, color: '#cfcab9' }}>{tx('estimate', lang)}</div>
                            <div className="hint" style={{ color: '#cfcab9' }}>{tx('estimateNote', lang)}</div>
                          </div>
                          <div className="amt">{inr(est)}</div>
                        </div>
                      ) : (
                        <div className="banner" style={{ marginBottom: 0 }}>
                          <span className="grow">{tx('estimateOff', lang)}</span>
                        </div>
                      )}

                      {error && (
                        <div className="error-text" role="alert">
                          {error}
                        </div>
                      )}

                      <div className="row row-wrap cust-step-actions">
                        <button type="button" className="btn" onClick={() => setStep('files')} disabled={busy}>
                          ← {tx('back', lang)}
                        </button>
                        <button type="button" className="btn btn-ink grow" onClick={submit} disabled={busy}>
                          {busy ? tx('submitting', lang) : `${tx('submit', lang)} →`}
                        </button>
                      </div>
                    </div>
                  </section>
                )}
              </>
            )}
          </>
        )}

        <div style={{ textAlign: 'center', marginTop: 34, fontSize: 12.5, color: 'var(--muted)' }}>
          <a href="/" style={{ textDecoration: 'none' }}>{tx('poweredBy', lang)}</a>
        </div>
      </main>

      {!isSuccess && mode === 'print' && (step === 'files' || step === 'options') && service && (
        <div className="cust-sticky-bar">
          <button type="button" className="btn" onClick={goBackStep} disabled={busy}>
            ← {tx('back', lang)}
          </button>
          {step === 'files' ? (
            <button type="button" className="btn btn-ink grow" onClick={goNextStep}>
              {tx('next', lang)} →
            </button>
          ) : (
            <button type="button" className="btn btn-ink grow" onClick={submit} disabled={busy}>
              {busy ? tx('submitting', lang) : `${tx('submit', lang)} →`}
            </button>
          )}
        </div>
      )}

      {detailRec && detailTag && (
        <div
          className="overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="print-detail-id"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailId(null);
          }}
        >
          <div className="dialog print-detail">
            <div className="print-detail-head">
              <div style={{ minWidth: 0 }}>
                <div className="eyebrow">{tx('printDetails', lang)}</div>
                <div className="print-detail-id" id="print-detail-id">
                  {detailRec.printId}
                </div>
              </div>
              <span className={detailTag.cls}>{detailTag.label}</span>
            </div>
            <div className="print-detail-status">{detailText}</div>
            <div className="pc-specs">
              <div className="pc-row">
                <span className="pc-k">{tx('jobTypeLabel', lang)}</span>
                <span className="pc-v">{detailRec.serviceName}</span>
              </div>
              <div className="pc-row">
                <span className="pc-k">{tx('filesLabel', lang)}</span>
                <span className="pc-v">
                  <span className="print-detail-files">
                    {(detailRec.files.length ? detailRec.files : [{ name: '—', pages: 1, copies: 1, estimate: 0 }]).map((f, i) => (
                      <span key={i} style={{ overflowWrap: 'anywhere' }}>
                        {f.name}
                      </span>
                    ))}
                  </span>
                </span>
              </div>
              <div className="pc-row">
                <span className="pc-k">{tx('pagesShort', lang)}</span>
                <span className="pc-v">{detailRec.pages}</span>
              </div>
              <div className="pc-row">
                <span className="pc-k">{tx('copies', lang)}</span>
                <span className="pc-v">{detailRec.copies}</span>
              </div>
              <div className="pc-row">
                <span className="pc-k">{tx('colour', lang)}</span>
                <span className="pc-v">{detailRec.color === 'color' ? tx('colourOpt', lang) : 'B/W'}</span>
              </div>
              <div className="pc-row">
                <span className="pc-k">{tx('sides', lang)}</span>
                <span className="pc-v">{detailRec.sides === 'both' ? tx('bothSides', lang) : tx('oneSide', lang)}</span>
              </div>
              <div className="pc-row">
                <span className="pc-k">{tx('noteLabel', lang)}</span>
                <span className="pc-v pc-v-note">{detailRec.note || tx('noteNone', lang)}</span>
              </div>
              {detailRec.showEstimate && detailRec.estimate > 0 && (
                <div className="pc-row">
                  <span className="pc-k">{tx('estimate', lang)}</span>
                  <span className="pc-v">{inr(detailRec.estimate)}</span>
                </div>
              )}
              <div className="pc-row">
                <span className="pc-k">{tx('paidLabel', lang)}</span>
                <span className="pc-v">
                  {detailRec.paidAmount && detailRec.paidAmount > 0
                    ? inr(detailRec.paidAmount)
                    : detailRec.status === 'done'
                      ? tx('notRecorded', lang)
                      : tx('payAtCounter', lang)}
                </span>
              </div>
              <div className="pc-row">
                <span className="pc-k">{tx('timeTakenLabel', lang)}</span>
                <span className="pc-v">{detailTime}</span>
              </div>
            </div>
            <div className="print-detail-times">
              <div>
                <span>{tx('sentLabel', lang)}</span>
                <strong>{fmtDateTime(new Date(detailRec.submittedAt).toISOString())}</strong>
              </div>
              {detailRec.printingAt && (
                <div>
                  <span>{tx('printStartLabel', lang)}</span>
                  <strong>{fmtDateTime(new Date(detailRec.printingAt).toISOString())}</strong>
                </div>
              )}
              {detailRec.printedAt && (
                <div>
                  <span>{tx('printedLabel', lang)}</span>
                  <strong>{fmtDateTime(new Date(detailRec.printedAt).toISOString())}</strong>
                </div>
              )}
              {detailRec.doneAt && (
                <div>
                  <span>{tx('doneLabel', lang)}</span>
                  <strong>{fmtDateTime(new Date(detailRec.doneAt).toISOString())}</strong>
                </div>
              )}
            </div>
            <div className="hint" style={{ marginBottom: 12 }}>{tx('savedLocallyNote', lang)}</div>
            <div className="row row-wrap">
              <button type="button" className="btn btn-ink grow" onClick={() => setDetailId(null)}>
                {tx('close', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
