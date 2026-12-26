'use client';

import { useState } from 'react';
import { api, type ShopInfo } from './types';

export default function ShopSetupModal({
  shop,
  onSaved,
  onClose,
}: {
  shop: ShopInfo;
  onSaved: (shop: ShopInfo) => Promise<void>;
  onClose: () => void;
}) {
  const [shopName, setShopName] = useState(shop.name);
  const [ownerName, setOwnerName] = useState(shop.owner_name);
  const [phone, setPhone] = useState(shop.phone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await api('/api/shop/settings', {
        method: 'PUT',
        body: { name: shopName, owner_name: ownerName, phone },
      });
      if (data.shop) await onSaved(data.shop as unknown as ShopInfo);
    } catch (e2) {
      setError(e2 instanceof Error ? e2.message : 'Could not save shop details.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="setup-title">
      <div className="dialog" style={{ maxWidth: 480 }}>
        <div className="eyebrow">Welcome to Print Mitra</div>
        <h2 className="h2" id="setup-title" style={{ margin: '8px 0 8px', fontSize: 28 }}>
          Tell us about your shop
        </h2>
        <p style={{ color: 'var(--ink-soft)', marginBottom: 18 }}>
          Your Google account is connected. Add your shop details so customers see the right name on the shop page and poster.
        </p>
        <form className="stack" onSubmit={save}>
          <div className="field">
            <label htmlFor="setup-shop">Shop name</label>
            <input
              id="setup-shop"
              className="input"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="e.g. Verma Cyber Cafe"
              required
              minLength={2}
              maxLength={80}
              autoFocus
            />
          </div>
          <div className="field">
            <label htmlFor="setup-owner">Owner name</label>
            <input
              id="setup-owner"
              className="input"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Your full name"
              required
              minLength={2}
              maxLength={80}
            />
          </div>
          <div className="field">
            <label htmlFor="setup-phone">Mobile number</label>
            <input
              id="setup-phone"
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              inputMode="numeric"
              placeholder="10-digit mobile"
              required
            />
          </div>
          {error && (
            <div className="error-text" role="alert">
              {error}
            </div>
          )}
          <div className="row row-wrap" style={{ marginTop: 4 }}>
            <button className="btn btn-ink grow" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save shop details'}
            </button>
            <button className="btn btn-ghost" type="button" onClick={onClose} disabled={busy}>
              Later
            </button>
          </div>
          <p className="hint">You can change these any time in Settings → Shop details.</p>
        </form>
      </div>
    </div>
  );
}
