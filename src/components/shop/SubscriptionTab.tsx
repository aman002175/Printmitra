'use client';

import { useEffect, useMemo, useState } from 'react';
import { api, type PaymentRow, type ShopState } from './types';
import { statusTagClass, statusText } from './types';
import { fmtDate, fmtDateTime, inr } from '@/lib/format';

export function PayPanel({
  state,
  onChanged,
  toast,
}: {
  state: ShopState;
  onChanged: () => Promise<void>;
  toast: (m: string) => void;
}) {
  const { shop, globals } = state;
  const pending = state.payments.find((p) => p.status === 'pending');
  const [qr, setQr] = useState('');
  const [txn, setTxn] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const amount = globals.subscription_price;
  const upiText = useMemo(
    () =>
      `upi://pay?pa=${encodeURIComponent(globals.admin_upi_id)}&pn=${encodeURIComponent(globals.admin_upi_name)}&am=${amount}&cu=INR&tn=${encodeURIComponent(`PM-${shop.slug}`)}`,
    [globals.admin_upi_id, globals.admin_upi_name, amount, shop.slug]
  );

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/qr?text=${encodeURIComponent(upiText)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d.dataUrl) setQr(d.dataUrl);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [upiText]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    if (!txn.trim()) {
      setErr('Enter the UPI transaction reference (UTR).');
      return;
    }
    setBusy(true);
    try {
      await api('/api/shop/payment', { method: 'POST', body: { upi_txn_id: txn.trim(), note: note.trim() } });
      setTxn('');
      setNote('');
      await onChanged();
      toast('Payment submitted. You get +4 days right away while we verify.');
    } catch (e2) {
      const msg = e2 instanceof Error ? e2.message : 'Could not submit payment.';
      setErr(msg);
    } finally {
      setBusy(false);
    }
  }

  async function copyUpi() {
    try {
      await navigator.clipboard.writeText(globals.admin_upi_id);
      toast('UPI ID copied.');
    } catch {
      toast('Copy failed. Note the UPI ID by hand.');
    }
  }

  return (
    <div className="grid-2">
      <div>
        <div className="eyebrow">Pay with any UPI app</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '10px 0 14px', flexWrap: 'wrap' }}>
          <div style={{ fontSize: 44, fontWeight: 900, letterSpacing: '-0.04em', lineHeight: 1 }}>{inr(amount)}</div>
          <span className="tag tag-soft tag-wrap">1 month · {shop.name}</span>
        </div>
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qr}
            alt={`UPI QR to pay ${inr(amount)}`}
            style={{ width: 200, height: 200, border: '1.5px solid var(--ink)', borderRadius: 10, background: '#fff', padding: 8 }}
          />
        ) : (
          <div style={{ width: 200, height: 200, border: '1.5px dashed var(--ink)', borderRadius: 10, display: 'grid', placeItems: 'center', fontSize: 13, color: 'var(--muted)' }}>
            Loading QR…
          </div>
        )}
        <div className="field" style={{ marginTop: 14 }}>
          <span className="label">UPI ID</span>
          <div className="row">
            <span className="mono" style={{ fontWeight: 700, fontSize: 15 }}>{globals.admin_upi_id}</span>
            <button type="button" className="btn btn-sm" onClick={copyUpi}>
              Copy
            </button>
          </div>
          <span className="hint">Name: {globals.admin_upi_name}. Any UPI app works: GPay, PhonePe, Paytm, BHIM.</span>
        </div>
        <a className="btn btn-yellow btn-sm" href={upiText} style={{ marginTop: 12 }}>
          Open UPI app on this phone
        </a>
      </div>

      <div>
        {pending ? (
          <div className="banner banner-yellow" style={{ marginBottom: 12 }}>
            <span className="grow">
              <b>Payment waiting for verification.</b>
              <br />
              {inr(pending.amount)} · UTR <span className="mono">{pending.upi_txn_id}</span> · submitted {fmtDateTime(pending.created_at)}.
              {shop.grace_until ? ` Your access continues till ${fmtDateTime(shop.grace_until)} while we check our UPI history.` : ''}
            </span>
          </div>
        ) : null}

        {pending ? (
          <div className="panel" style={{ background: '#fbf9f1' }}>
            <h3 className="h3" style={{ marginBottom: 8 }}>What happens next</h3>
            <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6, fontSize: 14.5, color: 'var(--ink-soft)' }}>
              <li>We check our UPI history for your UTR.</li>
              <li>On accept, the used days are adjusted and your next 30 days start from the day we verify.</li>
              <li>If we cannot find the payment, the request is declined and you can submit the correct UTR.</li>
            </ol>
          </div>
        ) : (
          <form className="stack" onSubmit={submit}>
            <div className="eyebrow">Step 2 · After paying</div>
            <h3 className="h3">Tell us your UPI reference</h3>
            <div className="field">
              <label htmlFor="pay-utr">UTR / transaction reference</label>
              <input
                id="pay-utr"
                className="input mono"
                value={txn}
                onChange={(e) => setTxn(e.target.value)}
                placeholder="e.g. 402913845671"
                maxLength={80}
                required
              />
              <span className="hint">Find it in your UPI app under the payment details.</span>
            </div>
            <div className="field">
              <label htmlFor="pay-note">Note (optional)</label>
              <input id="pay-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Paid from 98xxxxxx10" maxLength={200} />
            </div>
            {err && (
              <div className="error-text" role="alert">
                {err}
              </div>
            )}
            <button className="btn btn-ink" type="submit" disabled={busy}>
              {busy ? 'Submitting…' : `I have paid ${inr(amount)} · Submit for verification`}
            </button>
            <p className="hint">
              As soon as you submit, your shop gets +4 days of access while the payment is verified. If the payment is declined, that grace is removed.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

export default function SubscriptionTab({
  state,
  onChanged,
  toast,
}: {
  state: ShopState;
  onChanged: () => Promise<void>;
  toast: (m: string) => void;
}) {
  const { shop, status } = state;
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = state.payments.find((p) => p.status === 'pending');

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!msg.trim()) return;
    setBusy(true);
    try {
      await api('/api/shop/message', { method: 'POST', body: { body: msg.trim() } });
      setMsg('');
      await onChanged();
      toast('Message sent to Print Mitra.');
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : 'Could not send message.');
    } finally {
      setBusy(false);
    }
  }

  function payBadge(p: PaymentRow) {
    if (p.status === 'verified') return <span className="tag tag-green">Verified</span>;
    if (p.status === 'declined') return <span className="tag tag-red">Declined</span>;
    return <span className="tag tag-yellow">Pending</span>;
  }

  return (
    <div className="stack" style={{ gap: 18 }}>
      <section className="panel">
        <div className="panel-title">
          <h2 className="h3">Current plan</h2>
          <span className={statusTagClass(status)}>{statusText(status)}</span>
        </div>
        <div className="stats" style={{ marginBottom: 8 }}>
          <div className="stat stat-yellow">
            <div className="k">Plan</div>
            <div className="v" style={{ fontSize: 24 }}>{shop.plan_status === 'trial' ? 'Free trial' : 'Monthly'}</div>
            <div className="s">{inr(state.globals.subscription_price)} / month after trial</div>
          </div>
          <div className="stat">
            <div className="k">Started</div>
            <div className="v" style={{ fontSize: 20 }}>{fmtDate(shop.plan_start)}</div>
            <div className="s">&nbsp;</div>
          </div>
          <div className="stat">
            <div className="k">{shop.plan_status === 'trial' ? 'Trial ends' : 'Next renewal'}</div>
            <div className="v" style={{ fontSize: 20 }}>{fmtDate(shop.plan_end)}</div>
            <div className="s">
              {state.daysLeft >= 0 ? `${state.daysLeft} day${state.daysLeft === 1 ? '' : 's'} left` : `${Math.abs(state.daysLeft)} day${Math.abs(state.daysLeft) === 1 ? '' : 's'} past due`}
            </div>
          </div>
          <div className="stat">
            <div className="k">Grace period</div>
            <div className="v" style={{ fontSize: 20 }}>{state.globals.grace_days} days</div>
            <div className="s">Auto-block after {state.globals.block_days} days unpaid</div>
          </div>
        </div>
        {shop.grace_until && new Date(shop.grace_until).getTime() > Date.now() && pending ? (
          <div className="banner banner-yellow" style={{ marginBottom: 0 }}>
            <span className="grow">
              <b>Grace access active till {fmtDateTime(shop.grace_until)}.</b> Payment is pending verification. Send the correct UTR if you have not already.
            </span>
          </div>
        ) : null}
      </section>

      {status !== 'blocked' && (
        <section className="panel">
          <div className="panel-title">
            <h2 className="h3">Pay {inr(state.globals.subscription_price)} by UPI</h2>
          </div>
          <PayPanel state={state} onChanged={onChanged} toast={toast} />
        </section>
      )}

      <section className="panel">
        <h2 className="h3" style={{ marginBottom: 12 }}>Payment history</h2>
        {state.payments.length === 0 ? (
          <p className="hint">No payments yet.</p>
        ) : (
          <div className="table-wrap stack-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>UTR / ref</th>
                  <th>Status</th>
                  <th>Verified</th>
                </tr>
              </thead>
              <tbody>
                {state.payments.map((p) => (
                  <tr key={p.id}>
                    <td data-label="Date">{fmtDate(p.created_at)}</td>
                    <td data-label="Amount" style={{ fontWeight: 700 }}>{inr(p.amount)}</td>
                    <td data-label="UTR / ref" className="mono" style={{ fontSize: 13 }}>{p.upi_txn_id || '—'}</td>
                    <td data-label="Status">{payBadge(p)}</td>
                    <td data-label="Verified">{p.verified_at ? fmtDate(p.verified_at) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <h2 className="h3" style={{ marginBottom: 12 }}>Message Print Mitra</h2>
        <form className="stack" onSubmit={sendMessage}>
          <div className="field">
            <label htmlFor="shop-msg">Your message</label>
            <textarea id="shop-msg" className="textarea" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Payment not showing? Need help with the QR poster? Write here." maxLength={1000} />
          </div>
          <div>
            <button className="btn btn-ink btn-sm" type="submit" disabled={busy || !msg.trim()}>
              {busy ? 'Sending…' : 'Send message'}
            </button>
          </div>
        </form>
        {state.messages.length > 0 && (
          <div className="stack" style={{ marginTop: 16, gap: 8 }}>
            {state.messages.map((m) => (
              <div key={m.id} style={{ border: '1px solid var(--line)', borderRadius: 8, padding: '9px 12px', fontSize: 14 }}>
                <div style={{ overflowWrap: 'anywhere' }}>{m.body}</div>
                <div className="hint">{fmtDateTime(m.created_at)}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
