'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { inr } from '@/lib/format';
import type { PublicJob } from './shop/types';

type Paper = 'a4' | 'a5' | 'letter' | 'photo';

const PAPERS: Record<Paper, { label: string; css: string; w: number; h: number }> = {
  a4: { label: 'A4', css: 'A4', w: 210, h: 297 },
  a5: { label: 'A5', css: 'A5', w: 148, h: 210 },
  letter: { label: 'Letter', css: 'Letter', w: 216, h: 279 },
  photo: { label: '4×6 inch photo', css: '4in 6in', w: 102, h: 152 },
};

export default function PrintView({ job }: { job: PublicJob }) {
  const isPdf = job.mime === 'application/pdf' || job.file_name.toLowerCase().endsWith('.pdf');
  const isImage = job.mime.startsWith('image/');
  const fileUrl = `/api/jobs/${job.id}/file`;
  const price = job.price_estimate || 0;

  const [paper, setPaper] = useState<Paper>('a4');
  const [landscape, setLandscape] = useState(false);
  const [fit, setFit] = useState<'fit' | 'fill'>('fit');
  const [zoom, setZoom] = useState(100);
  const [ready, setReady] = useState(false);
  const [phone, setPhone] = useState(false);
  const [uaChecked, setUaChecked] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [status, setStatus] = useState<PublicJob['status']>(job.status === 'new' ? 'printing' : job.status);
  const [paid, setPaid] = useState(job.paid_amount || 0);
  const [busy, setBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const imgRef = useRef<HTMLImageElement | null>(null);
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const autoRanRef = useRef(false);
  const printingSentRef = useRef(job.status !== 'new');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggerRef = useRef<() => void>(() => undefined);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(''), 3200);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  useEffect(() => {
    setPhone(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
    setUaChecked(true);
    document.title = `${job.print_id} · ${job.file_name}`;
  }, [job.print_id, job.file_name]);

  const handleAfterPrint = useCallback(() => {
    setConfirmOpen(true);
  }, []);

  // afterprint fires when the system print dialog closes
  useEffect(() => {
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, [handleAfterPrint]);

  async function patchJob(action: string): Promise<PublicJob | null> {
    const res = await fetch(`/api/shop/jobs/${job.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const data = (await res.json().catch(() => ({}))) as { job?: PublicJob; error?: string };
    if (!res.ok) throw new Error(data.error || 'Could not update this job.');
    return data.job || null;
  }

  function markPrinting() {
    if (printingSentRef.current) return;
    printingSentRef.current = true;
    setStatus((prev) => (prev === 'new' ? 'printing' : prev));
    fetch(`/api/shop/jobs/${job.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'print' }),
    }).catch(() => undefined);
  }

  function triggerPrint() {
    setConfirmOpen(false);
    markPrinting();
    if (isPdf) {
      if (phone) {
        window.open(fileUrl, '_blank', 'noopener');
        showToast('PDF opened. Use the print button in the viewer.');
        return;
      }
      try {
        const win = frameRef.current?.contentWindow;
        if (!win) throw new Error('no frame');
        win.focus();
        win.print();
      } catch {
        window.open(fileUrl, '_blank', 'noopener');
        showToast('Opened the PDF. Use its print button.');
      }
    } else if (isImage) {
      window.print();
    } else {
      window.open(fileUrl, '_blank', 'noopener');
      showToast('This file opens in a new tab. Print it from there.');
    }
  }
  triggerRef.current = triggerPrint;

  // Ctrl+P / Cmd+P prints this job directly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        triggerRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // print straight away once the file is ready
  useEffect(() => {
    if (!ready || !uaChecked || autoRanRef.current) return;
    autoRanRef.current = true;
    if (isPdf && phone) return;
    const t = setTimeout(() => triggerRef.current(), 300);
    return () => clearTimeout(t);
  }, [ready, uaChecked, isPdf, phone]);

  function onFrameLoad() {
    setReady(true);
    const win = frameRef.current?.contentWindow;
    if (!win) return;
    try {
      win.addEventListener('afterprint', handleAfterPrint);
      win.addEventListener('keydown', (e: KeyboardEvent) => {
        if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'p') {
          e.preventDefault();
          triggerRef.current();
        }
      });
    } catch {
      // viewer does not allow script access; toolbar buttons still work
    }
  }

  async function markPrinted() {
    if (busy) return;
    setBusy(true);
    try {
      const updated = await patchJob('printed');
      setStatus(updated?.status || 'printed');
      showToast('Marked printed. Hand it over, then press Done.');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not update this job.');
    } finally {
      setBusy(false);
    }
  }

  async function markDone() {
    if (busy) return;
    setBusy(true);
    try {
      const updated = await patchJob('done');
      setStatus(updated?.status || 'done');
      setPaid(updated?.paid_amount ?? price);
      showToast(updated && updated.paid_amount > 0 ? `Job done · ${inr(updated.paid_amount)} added to today's collection.` : 'Job done.');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not update this job.');
    } finally {
      setBusy(false);
    }
  }

  function closeTab() {
    window.opener?.focus();
    window.close();
    // if the browser keeps this tab open, go back to the dashboard instead
    setTimeout(() => {
      if (!window.closed) window.location.href = '/shop';
    }, 300);
  }

  const sheetStyle = {
    aspectRatio: `${landscape ? PAPERS[paper].h : PAPERS[paper].w} / ${landscape ? PAPERS[paper].w : PAPERS[paper].h}`,
    '--print-fit': fit === 'fill' ? 'cover' : 'contain',
    '--print-zoom': `${zoom}%`,
  } as CSSProperties;

  return (
    <div className="print-root">
      <header className="print-bar print-ui">
        <div className="wrap print-bar-in">
          <div className="row" style={{ gap: 8 }}>
            <a className="dash-brand" href="/shop">
              <span className="l-logo-mark">PM</span>
              Print Mitra
            </a>
            <span className="print-id-tag mono">{job.print_id}</span>
          </div>
          <div className="row row-wrap">
            <button className="btn btn-sm btn-ink" type="button" onClick={() => triggerPrint()}>
              {isPdf && phone ? 'Open PDF' : 'Print now'}
            </button>
            {status === 'printing' && (
              <button className="btn btn-sm" type="button" disabled={busy} onClick={markPrinted}>
                Mark printed
              </button>
            )}
            {status === 'printed' && (
              <button className="btn btn-sm" type="button" disabled={busy} onClick={markDone}>
                Done{price > 0 ? ` · ${inr(price)}` : ''}
              </button>
            )}
            <a className="btn btn-sm btn-ghost" href={fileUrl} target="_blank" rel="noreferrer">
              Open file ↗
            </a>
            <a className="btn btn-sm btn-ghost" href="/shop">
              Dashboard
            </a>
          </div>
        </div>
      </header>

      <main className="wrap print-layout">
        <section className="print-left">
          <div className="print-headline">
            <div className="eyebrow">
              {job.service_name} · {job.print_id}
            </div>
            <h1 className="h2" style={{ fontSize: 24 }}>
              {job.file_name}
            </h1>
            <p className="hint">
              {job.pages} {job.pages === 1 ? 'page' : 'pages'} × {job.copies} {job.copies === 1 ? 'copy' : 'copies'} · {job.color === 'color' ? 'Colour' : 'B/W'} ·{' '}
              {job.sides === 'both' ? 'Both sides' : 'One side'}
              {status === 'done' ? ' · Done' : status === 'printed' ? ' · Printed' : ''}
            </p>
          </div>

          {isImage ? (
            <div className="print-sheet" style={sheetStyle}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={fileUrl}
                alt={job.file_name}
                onLoad={() => setReady(true)}
                onError={() => showToast('Could not load this file. It may be cleaned up.')}
              />
            </div>
          ) : isPdf ? (
            <div className="print-pdf-box">
              <iframe ref={frameRef} className="print-pdf-frame" src={`${fileUrl}#view=FitH`} title={job.file_name} onLoad={onFrameLoad} />
            </div>
          ) : (
            <div className="empty">
              <div className="big">Preview is not available for this file type.</div>
              <p>Open the file and print it from there.</p>
              <a className="btn btn-sm btn-ink" href={fileUrl} target="_blank" rel="noreferrer">
                Open file ↗
              </a>
            </div>
          )}
        </section>

        {isImage ? (
          <aside className="panel print-settings print-ui">
            <h2 className="h3">Adjust the file</h2>
            <p className="hint">Set the paper, fit and zoom here. Printer choice, copies, colour and more printer settings are in the system print dialog.</p>
            <div className="field">
              <label htmlFor="print-paper">Paper size</label>
              <select id="print-paper" className="select" value={paper} onChange={(e) => setPaper(e.target.value as Paper)}>
                {(Object.keys(PAPERS) as Paper[]).map((k) => (
                  <option key={k} value={k}>
                    {PAPERS[k].label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="print-orient">Orientation</label>
              <select id="print-orient" className="select" value={landscape ? 'landscape' : 'portrait'} onChange={(e) => setLandscape(e.target.value === 'landscape')}>
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="print-fit">Fit on paper</label>
              <select id="print-fit" className="select" value={fit} onChange={(e) => setFit(e.target.value as 'fit' | 'fill')}>
                <option value="fit">Fit to page (no crop)</option>
                <option value="fill">Fill page (may crop)</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="print-zoom">Zoom · {zoom}%</label>
              <input id="print-zoom" className="print-range" type="range" min={50} max={100} step={5} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
            </div>
            <button className="btn btn-ink" type="button" onClick={() => triggerPrint()}>
              Print now
            </button>
            <div className="print-note">
              The print dialog opens by itself. Press <b>Ctrl + P</b> any time to open it again. Choose your printer and its settings there.
            </div>
          </aside>
        ) : isPdf ? (
          <aside className="panel print-settings print-ui">
            <h2 className="h3">Print the PDF</h2>
            <p className="hint">
              {phone
                ? 'Phone browsers cannot print a PDF opened inside a page. Open the PDF and use the print button in the viewer.'
                : 'The PDF print window opens by itself. Paper size, pages, orientation and printer settings are in the print dialog.'}
            </p>
            <button className="btn btn-ink" type="button" onClick={() => triggerPrint()}>
              {phone ? 'Open PDF' : 'Print now'}
            </button>
            <a className="btn" href={fileUrl} target="_blank" rel="noreferrer">
              Open file in new tab ↗
            </a>
            <div className="print-note">
              Press <b>Ctrl + P</b> to open the print dialog directly. Wrong pages? Adjust them in the print dialog before printing.
            </div>
          </aside>
        ) : null}
      </main>

      {isImage && <style>{`@page { size: ${PAPERS[paper].css} ${landscape ? 'landscape' : 'portrait'}; margin: 6mm; }`}</style>}

      {confirmOpen && (
        <div
          className="overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="print-confirm-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmOpen(false);
          }}
        >
          <div className="dialog" style={{ maxWidth: 560 }}>
            <div className="spread" style={{ marginBottom: 12 }}>
              <div>
                <div className="eyebrow">After print</div>
                <h2 className="h2" id="print-confirm-title" style={{ fontSize: 26 }}>
                  {status === 'done' ? 'Job done' : status === 'printed' ? 'Marked as printed' : 'Did the print come out right?'}
                </h2>
              </div>
              <span className="tag tag-yellow">{job.print_id}</span>
            </div>

            {status === 'done' ? (
              <p style={{ color: 'var(--ink-soft)', marginBottom: 16 }}>
                This job is complete. You can close this tab.{paid > 0 ? ` ${inr(paid)} added to today's collection.` : ''}
              </p>
            ) : (
              <div className="pc-specs" style={{ marginBottom: 14 }}>
                <div className="pc-row">
                  <span className="pc-k">File</span>
                  <span className="pc-v pc-v-name">{job.file_name}</span>
                </div>
                <div className="pc-row">
                  <span className="pc-k">Pages</span>
                  <span className="pc-v">{job.pages}</span>
                </div>
                <div className="pc-row">
                  <span className="pc-k">Copies</span>
                  <span className="pc-v">{job.copies}</span>
                </div>
                <div className="pc-row">
                  <span className="pc-k">Colour</span>
                  <span className="pc-v">{job.color === 'color' ? 'Colour' : 'B/W'}</span>
                </div>
                <div className="pc-row">
                  <span className="pc-k">Sides</span>
                  <span className="pc-v">{job.sides === 'both' ? 'Both sides' : 'One side'}</span>
                </div>
                <div className="pc-row">
                  <span className="pc-k">Note</span>
                  <span className="pc-v pc-v-note">{job.note?.trim() ? job.note.trim() : 'No note'}</span>
                </div>
                <div className="pc-row">
                  <span className="pc-k">Service</span>
                  <span className="pc-v" style={{ fontSize: 17 }}>
                    {job.service_name}
                  </span>
                </div>
              </div>
            )}

            {status === 'done' ? (
              <div className="row row-wrap">
                <button className="btn btn-ink grow" type="button" onClick={closeTab}>
                  Close tab
                </button>
                <a className="btn" href="/shop">
                  Go to dashboard
                </a>
              </div>
            ) : (
              <>
                <p className="hint" style={{ marginBottom: 12 }}>
                  {status === 'printing'
                    ? 'If it looks right, mark it printed. Use Print again if the printout was wrong.'
                    : price > 0
                      ? 'Hand it over and collect the payment. Done adds it to today’s collection.'
                      : 'Hand it over, then press Done.'}
                </p>
                <div className="stack" style={{ gap: 10 }}>
                  {status === 'printing' ? (
                    <button className="btn btn-ink btn-block" type="button" disabled={busy} onClick={markPrinted}>
                      Printed ✓ · Hand it over
                    </button>
                  ) : (
                    <button className="btn btn-ink btn-block" type="button" disabled={busy} onClick={markDone}>
                      {price > 0 ? `Done · ${inr(price)} · Add to collection` : 'Done'}
                    </button>
                  )}
                  <div className="row row-wrap">
                    <button className="btn" type="button" disabled={busy} onClick={() => triggerPrint()}>
                      Print again
                    </button>
                    <button className="btn btn-ghost" type="button" onClick={() => setConfirmOpen(false)}>
                      Adjust & print again
                    </button>
                  </div>
                </div>
              </>
            )}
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
