'use client';

import { useState } from 'react';
import { api, type ShopInfo, type ShopState } from './types';

export default function SettingsTab({
  state,
  onChanged,
  toast,
  onShopSaved,
}: {
  state: ShopState;
  onChanged: () => Promise<void>;
  toast: (m: string) => void;
  onShopSaved?: (shop: ShopInfo) => void;
}) {
  const s = state.settings;
  const [shopName, setShopName] = useState(state.shop.name);
  const [ownerName, setOwnerName] = useState(state.shop.owner_name);
  const [phone, setPhone] = useState(state.shop.phone);
  const [sbusy, setSbusy] = useState(false);
  const [copies, setCopies] = useState(s.default_copies || '1');
  const [color, setColor] = useState(s.default_color || 'bw');
  const [sides, setSides] = useState(s.default_sides || 'one');
  const [cleanup, setCleanup] = useState(s.cleanup_minutes || '30');
  const [openTime, setOpenTime] = useState(s.open_time || '09:00');
  const [closeTime, setCloseTime] = useState(s.close_time || '21:00');
  const [showEstimate, setShowEstimate] = useState(s.show_estimate === '1');
  const [printer, setPrinter] = useState(state.shop.printer_status);
  const [printerNote, setPrinterNote] = useState(state.shop.printer_note || '');
  const [busy, setBusy] = useState(false);
  const [pbusy, setPbusy] = useState(false);

  const shopDirty =
    shopName !== state.shop.name || ownerName !== state.shop.owner_name || phone !== state.shop.phone;

  async function saveShop(e: React.FormEvent) {
    e.preventDefault();
    setSbusy(true);
    try {
      const data = await api('/api/shop/settings', {
        method: 'PUT',
        body: { name: shopName, owner_name: ownerName, phone },
      });
      if (data.shop && onShopSaved) onShopSaved(data.shop as unknown as ShopInfo);
      await onChanged();
      toast('Shop details saved.');
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : 'Could not save shop details.');
    } finally {
      setSbusy(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/shop/settings', {
        method: 'PUT',
        body: {
          default_copies: Number(copies) || 1,
          default_color: color,
          default_sides: sides,
          cleanup_minutes: Number(cleanup) || 30,
          open_time: openTime,
          close_time: closeTime,
          show_estimate: showEstimate,
        },
      });
      await onChanged();
      toast('Print settings saved.');
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : 'Could not save settings.');
    } finally {
      setBusy(false);
    }
  }

  async function savePrinter(nextStatus?: 'ok' | 'busy' | 'off') {
    const st: 'ok' | 'busy' | 'off' = nextStatus || printer;
    setPbusy(true);
    try {
      await api('/api/shop/settings', { method: 'PUT', body: { printer_status: st, printer_note: st === 'ok' ? '' : printerNote } });
      if (nextStatus) setPrinter(nextStatus);
      if (st === 'ok') setPrinterNote('');
      await onChanged();
      toast(st === 'ok' ? 'Printer marked OK. Banner removed.' : 'Printer banner is live on your dashboard.');
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : 'Could not update printer status.');
    } finally {
      setPbusy(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 18 }}>
      <section className="panel">
        <div className="panel-title">
          <div>
            <h2 className="h3">Shop details</h2>
            <p className="hint">This name and owner name appear on your dashboard, QR poster and customer page.</p>
          </div>
        </div>
        <form className="stack" onSubmit={saveShop}>
          <div className="grid-3">
            <div className="field">
              <label htmlFor="shop-name">Shop name</label>
              <input id="shop-name" className="input" value={shopName} onChange={(e) => setShopName(e.target.value)} placeholder="e.g. Verma Cyber Cafe" required minLength={2} maxLength={80} />
            </div>
            <div className="field">
              <label htmlFor="owner-name">Owner name</label>
              <input id="owner-name" className="input" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Your full name" required minLength={2} maxLength={80} />
            </div>
            <div className="field">
              <label htmlFor="shop-phone">Mobile number</label>
              <input
                id="shop-phone"
                className="input"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                inputMode="numeric"
                placeholder="10-digit mobile"
                required
              />
            </div>
          </div>
          <div className="grid-3">
            <div>
              <div className="label">Login email</div>
              <div style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{state.shop.email}</div>
            </div>
            <div>
              <div className="label">Shop page</div>
              <a href={`/s/${state.shop.slug}`} target="_blank" rel="noreferrer" className="mono" style={{ fontSize: 13 }}>
                /s/{state.shop.slug} ↗
              </a>
            </div>
          </div>
          <div>
            <button className="btn btn-ink" type="submit" disabled={sbusy || !shopDirty}>
              {sbusy ? 'Saving…' : shopDirty ? 'Save shop details' : 'Shop details saved'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="panel-title">
          <div>
            <h2 className="h3">Printer status banner</h2>
            <p className="hint">If the printer is off or busy, show a banner across your dashboard. It also warns you when a job sits in printing for more than 10 minutes.</p>
          </div>
        </div>
        <div className="row row-wrap" style={{ alignItems: 'flex-end' }}>
          <div className="field" style={{ minWidth: 190 }}>
            <label htmlFor="printer-status">Printer state</label>
            <select id="printer-status" className="select" value={printer} onChange={(e) => setPrinter(e.target.value as ShopState['shop']['printer_status'])}>
              <option value="ok">OK · printing normally</option>
              <option value="busy">Busy · long queue</option>
              <option value="off">Off · not printing right now</option>
            </select>
          </div>
          <div className="field grow" style={{ minWidth: 220 }}>
            <label htmlFor="printer-note">Note shown to you (optional)</label>
            <input id="printer-note" className="input" value={printerNote} onChange={(e) => setPrinterNote(e.target.value)} placeholder="e.g. Toner change, back in 20 min" maxLength={120} />
          </div>
          <button className="btn btn-ink" type="button" disabled={pbusy} onClick={() => savePrinter()}>
            {pbusy ? 'Saving…' : printer === 'ok' ? 'Save printer status' : 'Show banner'}
          </button>
          {state.shop.printer_status !== 'ok' && (
            <button className="btn btn-ghost" type="button" disabled={pbusy} onClick={() => savePrinter('ok')}>
              Printer is OK now
            </button>
          )}
        </div>
      </section>

      <section className="panel">
        <h2 className="h3" style={{ marginBottom: 4 }}>Print defaults & customer options</h2>
        <p className="hint" style={{ marginBottom: 16 }}>These values are pre-filled on the customer page so most customers can just upload and submit.</p>
        <form className="stack" onSubmit={save}>
          <div className="grid-3">
            <div className="field">
              <label htmlFor="def-copies">Default copies</label>
              <input id="def-copies" className="input" type="number" min={1} max={20} value={copies} onChange={(e) => setCopies(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="def-color">Default colour mode</label>
              <select id="def-color" className="select" value={color} onChange={(e) => setColor(e.target.value)}>
                <option value="bw">B/W</option>
                <option value="color">Colour</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="def-sides">Default sides</label>
              <select id="def-sides" className="select" value={sides} onChange={(e) => setSides(e.target.value)}>
                <option value="one">One side</option>
                <option value="both">Both sides</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="def-cleanup">Auto-cleanup after (minutes)</label>
              <input id="def-cleanup" className="input" type="number" min={5} max={240} value={cleanup} onChange={(e) => setCleanup(e.target.value)} />
              <span className="hint">Files and jobs are deleted after this time. Default 30.</span>
            </div>
            <div className="field">
              <label htmlFor="open-time">Opens at</label>
              <input id="open-time" className="input" type="time" value={openTime} onChange={(e) => setOpenTime(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="close-time">Closes at</label>
              <input id="close-time" className="input" type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} />
            </div>
          </div>

          <label className="switch" htmlFor="show-estimate">
            <input id="show-estimate" type="checkbox" checked={showEstimate && state.globals.feature_estimates} disabled={!state.globals.feature_estimates} onChange={(e) => setShowEstimate(e.target.checked)} />
            <span>
              Show price estimate to customers
              <span className="hint" style={{ display: 'block', fontWeight: 400 }}>
                {state.globals.feature_estimates
                  ? 'Turn this off if you want customers to ask you for the price at the counter.'
                  : 'Estimates are switched off by the Print Mitra admin for all shops.'}
              </span>
            </span>
          </label>

          <div>
            <button className="btn btn-ink" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save settings'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
