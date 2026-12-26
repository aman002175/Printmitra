'use client';

import { useState } from 'react';
import { api, type ServiceRow } from './types';

type Props = {
  services: ServiceRow[];
  onChanged: () => Promise<void>;
  toast: (msg: string) => void;
};

function ServiceItem({ svc, onChanged, toast }: { svc: ServiceRow; onChanged: () => Promise<void>; toast: (m: string) => void }) {
  const [name, setName] = useState(svc.name);
  const [unit, setUnit] = useState(svc.unit);
  const [bw, setBw] = useState(String(svc.price_bw));
  const [color, setColor] = useState(String(svc.price_color));
  const [busy, setBusy] = useState(false);
  const dirty = name !== svc.name || unit !== svc.unit || bw !== String(svc.price_bw) || color !== String(svc.price_color);

  async function save(patch?: Record<string, unknown>) {
    setBusy(true);
    try {
      await api('/api/shop/services', {
        method: 'PATCH',
        body: {
          id: svc.id,
          name,
          unit,
          price_bw: Number(bw) || 0,
          price_color: Number(color) || 0,
          active: !!svc.active,
          ...patch,
        },
      });
      await onChanged();
      toast('Service saved.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  }

  async function toggle() {
    setBusy(true);
    try {
      await api('/api/shop/services', { method: 'PATCH', body: { id: svc.id, active: !svc.active } });
      await onChanged();
      toast(svc.active ? `${svc.name} is now hidden from customers.` : `${svc.name} is now on.`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not update.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete "${svc.name}"?`)) return;
    setBusy(true);
    try {
      await api(`/api/shop/services?id=${svc.id}`, { method: 'DELETE' });
      await onChanged();
      toast('Service deleted.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not delete.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="svc" style={{ opacity: svc.active ? 1 : 0.62 }}>
      <div className="svc-field svc-name">
        <label htmlFor={`svc-name-${svc.id}`}>Service name</label>
        <input id={`svc-name-${svc.id}`} className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
      </div>
      <div className="svc-field svc-unit">
        <label htmlFor={`svc-unit-${svc.id}`}>Pricing unit</label>
        <select id={`svc-unit-${svc.id}`} className="select" value={unit} onChange={(e) => setUnit(e.target.value as ServiceRow['unit'])}>
          <option value="page">Per page</option>
          <option value="sheet">Per sheet</option>
          <option value="job">Per job</option>
        </select>
      </div>
      <div className="svc-field">
        <label htmlFor={`svc-bw-${svc.id}`}>B/W rate (₹)</label>
        <input id={`svc-bw-${svc.id}`} className="input" type="number" min={0} step="0.5" value={bw} onChange={(e) => setBw(e.target.value)} />
      </div>
      <div className="svc-field">
        <label htmlFor={`svc-color-${svc.id}`}>Colour rate (₹)</label>
        <input id={`svc-color-${svc.id}`} className="input" type="number" min={0} step="0.5" value={color} onChange={(e) => setColor(e.target.value)} />
      </div>
      <div className="svc-actions">
        {dirty && (
          <button className="btn btn-sm btn-ink" disabled={busy} onClick={() => save()}>
            Save
          </button>
        )}
        <button
          className="btn btn-sm"
          disabled={busy}
          onClick={toggle}
          aria-pressed={!!svc.active}
          aria-label={`${svc.name} is ${svc.active ? 'on' : 'off'} for customers`}
          title={svc.active ? 'Hide from customer page' : 'Show on customer page'}
        >
          {svc.active ? 'On' : 'Off'}
        </button>
        {svc.kind === 'custom' && (
          <button className="btn btn-sm btn-ghost" style={{ color: 'var(--red)', padding: '7px 6px' }} disabled={busy} onClick={remove} aria-label={`Delete ${svc.name}`}>
            ✕
          </button>
        )}
      </div>
    </div>
  );
}

export default function ServicesTab({ services, onChanged, toast }: Props) {
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState('page');
  const [newBw, setNewBw] = useState('2');
  const [newColor, setNewColor] = useState('8');
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    try {
      await api('/api/shop/services', {
        method: 'POST',
        body: { name: newName.trim(), unit: newUnit, price_bw: Number(newBw) || 0, price_color: Number(newColor) || 0 },
      });
      setNewName('');
      await onChanged();
      toast('Service added.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not add.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 18 }}>
      <section className="panel">
        <div className="panel-title">
          <div>
            <h2 className="h3">Job types & prices</h2>
            <p className="hint">Customers see only the services that are switched on. B/W and colour rates feed the estimate on the customer page.</p>
          </div>
        </div>

        {services.map((s) => (
          <ServiceItem key={s.id} svc={s} onChanged={onChanged} toast={toast} />
        ))}
        <p className="hint" style={{ marginTop: 12 }}>
          Default services can be switched off but not deleted. Custom services can be deleted.
        </p>
      </section>

      <section className="panel">
        <h2 className="h3" style={{ marginBottom: 12 }}>
          Add a custom job type
        </h2>
        <form onSubmit={add} className="svc-add">
          <div className="field">
            <label htmlFor="svc-name">Service name</label>
            <input id="svc-name" className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Colour poster print" maxLength={60} />
          </div>
          <div className="field">
            <label htmlFor="svc-unit">Pricing unit</label>
            <select id="svc-unit" className="select" value={newUnit} onChange={(e) => setNewUnit(e.target.value)}>
              <option value="page">Per page</option>
              <option value="sheet">Per sheet</option>
              <option value="job">Per job</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="svc-bw">B/W rate (₹)</label>
            <input id="svc-bw" className="input" type="number" min={0} step="0.5" value={newBw} onChange={(e) => setNewBw(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="svc-color">Colour rate (₹)</label>
            <input id="svc-color" className="input" type="number" min={0} step="0.5" value={newColor} onChange={(e) => setNewColor(e.target.value)} />
          </div>
          <button className="btn btn-ink" type="submit" disabled={busy}>
            Add
          </button>
        </form>
      </section>
    </div>
  );
}
