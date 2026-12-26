'use client';

import { useCallback, useEffect, useState } from 'react';
import { fmtBytes, fmtDate, fmtDateTime, inr, timeAgo, toDateInput } from '@/lib/format';

type EffStatus = 'active' | 'trial' | 'grace' | 'overdue' | 'blocked';

type AdminShop = {
  id: number;
  slug: string;
  name: string;
  owner_name: string;
  phone: string;
  email: string;
  plan_status: string;
  effective_status: EffStatus;
  status_label: string;
  plan_start: string;
  plan_end: string;
  grace_until: string | null;
  printer_status: string;
  created_at: string;
  jobs_total: number;
  jobs_today: number;
  last_job_at: string | null;
  storage_bytes: number;
  files: number;
};

type AdminPayment = {
  id: number;
  shop_id: number;
  shop_name: string;
  amount: number;
  upi_txn_id: string | null;
  note: string | null;
  status: 'pending' | 'verified' | 'declined';
  created_at: string;
  verified_at: string | null;
};

type AdminMessage = { id: number; shop_id: number; body: string; created_at: string; read: number; shop_name: string };

type AdminGlobals = {
  subscription_price: number;
  admin_upi_id: string;
  admin_upi_name: string;
  feature_autocrop: boolean;
  feature_reports: boolean;
  feature_estimates: boolean;
  grace_days: number;
  block_days: number;
  trial_days: number;
  [k: string]: string | number | boolean;
};

type AdminState = {
  globals: AdminGlobals;
  overview: {
    totalShops: number;
    activeCount: number;
    trialCount: number;
    graceCount: number;
    overdueCount: number;
    blockedCount: number;
    mrr: number;
    todayTotal: number;
    todayCount: number;
    pendingCount: number;
    pendingTotal: number;
    storageTotal: number;
    filesTotal: number;
    jobsToday: number;
  };
  shops: AdminShop[];
  payments: AdminPayment[];
  messages: AdminMessage[];
  recentJobs: Array<{ id: number; print_id: string; service_name: string; file_name: string; status: string; created_at: string; price_estimate: number; shop_name: string }>;
  renewals: Array<{ id: number; name: string; plan_end: string; effective_status: EffStatus }>;
  recentShops: Array<{ id: number; name: string; owner_name: string; created_at: string; effective_status: EffStatus }>;
  now: string;
};

type Tab = 'overview' | 'shops' | 'payments' | 'settings';

function apiCall(url: string, opts?: { method?: string; body?: unknown }): Promise<Record<string, unknown>> {
  return fetch(url, {
    method: opts?.method || 'GET',
    headers: opts?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
  }).then(async (res) => {
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Something went wrong.');
    return data;
  });
}

function tagFor(status: EffStatus): string {
  if (status === 'active') return 'tag tag-green';
  if (status === 'blocked') return 'tag tag-red';
  if (status === 'trial' || status === 'grace') return 'tag tag-yellow';
  return 'tag tag-red';
}

function statusName(status: EffStatus): string {
  return status === 'grace' ? 'Grace' : status === 'overdue' ? 'Overdue' : status.charAt(0).toUpperCase() + status.slice(1);
}

const emptyShopForm = { shopName: '', ownerName: '', phone: '', email: '', password: 'shop1234', plan: 'trial' };

export default function AdminPanel({ adminName }: { adminName: string }) {
  const [state, setState] = useState<AdminState | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [toastMsg, setToastMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState(emptyShopForm);
  const [formError, setFormError] = useState('');

  const [viewShop, setViewShop] = useState<AdminShop | null>(null);
  const [editShop, setEditShop] = useState<AdminShop | null>(null);
  const [editForm, setEditForm] = useState({ name: '', owner_name: '', phone: '', email: '', plan_status: 'active', plan_start: '', plan_end: '', clear_grace: false });

  const [settingsForm, setSettingsForm] = useState<{
    subscription_price: string;
    admin_upi_id: string;
    admin_upi_name: string;
    grace_days: string;
    block_days: string;
    trial_days: string;
    feature_autocrop: boolean;
    feature_reports: boolean;
    feature_estimates: boolean;
  } | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  function toast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((cur) => (cur === msg ? '' : cur)), 2800);
  }

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/state');
      if (res.status === 401) {
        window.location.href = '/administrator-access';
        return;
      }
      const data = (await res.json()) as AdminState;
      setState(data);
      setError('');
      setSettingsForm((prev) =>
        prev ?? {
          subscription_price: String(data.globals.subscription_price),
          admin_upi_id: data.globals.admin_upi_id,
          admin_upi_name: data.globals.admin_upi_name,
          grace_days: String(data.globals.grace_days),
          block_days: String(data.globals.block_days),
          trial_days: String(data.globals.trial_days),
          feature_autocrop: data.globals.feature_autocrop,
          feature_reports: data.globals.feature_reports,
          feature_estimates: data.globals.feature_estimates,
        }
      );
    } catch {
      setError('Could not load admin data. Try again.');
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, [load]);

  async function run(fn: () => Promise<void>, okMsg?: string) {
    setBusy(true);
    try {
      await fn();
      await load();
      if (okMsg) toast(okMsg);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  async function submitAdd(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    try {
      await apiCall('/api/admin/shops', { method: 'POST', body: addForm });
      setAddOpen(false);
      setAddForm(emptyShopForm);
      await load();
      toast('Shop created. Login details are ready.');
    } catch (e2) {
      setFormError(e2 instanceof Error ? e2.message : 'Could not create shop.');
    }
  }

  function openEdit(s: AdminShop) {
    setEditShop(s);
    setEditForm({
      name: s.name,
      owner_name: s.owner_name,
      phone: s.phone,
      email: s.email,
      plan_status: s.plan_status,
      plan_start: toDateInput(s.plan_start),
      plan_end: toDateInput(s.plan_end),
      clear_grace: false,
    });
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editShop) return;
    setBusy(true);
    try {
      await apiCall(`/api/admin/shops/${editShop.id}`, {
        method: 'PATCH',
        body: {
          action: 'update',
          name: editForm.name,
          owner_name: editForm.owner_name,
          phone: editForm.phone,
          email: editForm.email,
          plan_status: editForm.plan_status,
          plan_start: editForm.plan_start ? new Date(`${editForm.plan_start}T00:00:00`).toISOString() : undefined,
          plan_end: editForm.plan_end ? new Date(`${editForm.plan_end}T23:59:59`).toISOString() : undefined,
          clear_grace: editForm.clear_grace,
        },
      });
      setEditShop(null);
      await load();
      toast('Shop updated.');
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : 'Could not update shop.');
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!settingsForm) return;
    setBusy(true);
    try {
      await apiCall('/api/admin/settings', {
        method: 'PUT',
        body: {
          subscription_price: Number(settingsForm.subscription_price),
          admin_upi_id: settingsForm.admin_upi_id,
          admin_upi_name: settingsForm.admin_upi_name,
          grace_days: Number(settingsForm.grace_days),
          block_days: Number(settingsForm.block_days),
          trial_days: Number(settingsForm.trial_days),
          feature_autocrop: settingsForm.feature_autocrop,
          feature_reports: settingsForm.feature_reports,
          feature_estimates: settingsForm.feature_estimates,
        },
      });
      await load();
      toast('Global settings saved.');
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : 'Could not save settings.');
    } finally {
      setBusy(false);
    }
  }

  if (!state) {
    return (
      <div className="wrap">
        <div className="empty" style={{ margin: '80px auto', maxWidth: 520 }}>
          <div className="big">{error || 'Loading admin panel…'}</div>
          {error ? (
            <button className="btn btn-sm" onClick={() => load()}>
              Try again
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  const { overview, globals } = state;
  const pendingPayments = state.payments.filter((p) => p.status === 'pending');
  const unreadMessages = state.messages.filter((m) => !m.read).length;
  const filteredShops = state.shops.filter((s) => {
    if (statusFilter !== 'all' && s.effective_status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return [s.name, s.owner_name, s.phone, s.email, s.slug].some((v) => v.toLowerCase().includes(q));
  });

  const tabs: Array<{ id: Tab; label: string; badge?: string | number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'shops', label: 'Shops', badge: state.shops.length },
    { id: 'payments', label: 'Payments & UPI', badge: pendingPayments.length || undefined },
    { id: 'settings', label: 'Settings', badge: unreadMessages || undefined },
  ];

  return (
    <div className="dash">
      <header className="dash-top">
        <div className="wrap dash-top-in">
          <a className="dash-brand" href="/administrator-access">
            <span className="l-logo-mark">PM</span>
            Print Mitra <span style={{ fontWeight: 500, fontSize: 14, color: '#cfcab9' }}>· Admin</span>
          </a>
          <div className="dash-user">
            <span>{adminName}</span>
            <a className="btn btn-ghost btn-sm" href="/" target="_blank" rel="noreferrer">
              Landing page ↗
            </a>
            <button className="btn btn-ghost btn-sm" onClick={logout} type="button">
              Log out
            </button>
          </div>
        </div>
      </header>

      <nav className="tabs" role="tablist" aria-label="Admin sections">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} type="button">
            {t.label}
            {t.badge !== undefined && <span className="count">{t.badge}</span>}
          </button>
        ))}
      </nav>

      <main className="wrap dash-body">
        {tab === 'overview' && (
          <div className="stack" style={{ gap: 18 }}>
            <div className="stats">
              <div className="stat stat-yellow">
                <div className="k">Monthly recurring revenue</div>
                <div className="v">{inr(overview.mrr)}</div>
                <div className="s">{overview.activeCount} active shops × {inr(globals.subscription_price)}</div>
              </div>
              <div className="stat">
                <div className="k">Shops</div>
                <div className="v">{overview.totalShops}</div>
                <div className="s">
                  {overview.trialCount} trial · {overview.blockedCount} blocked
                </div>
              </div>
              <div className="stat">
                <div className="k">Active subscriptions</div>
                <div className="v">{overview.activeCount}</div>
                <div className="s">
                  {overview.graceCount} grace · {overview.overdueCount} overdue
                </div>
              </div>
              <div className="stat">
                <div className="k">Today&apos;s payments</div>
                <div className="v">{inr(overview.todayTotal)}</div>
                <div className="s">{overview.todayCount} verified today</div>
              </div>
              <div className="stat">
                <div className="k">Pending payments</div>
                <div className="v">{overview.pendingCount}</div>
                <div className="s">{inr(overview.pendingTotal)} waiting to verify</div>
              </div>
              <div className="stat">
                <div className="k">Jobs today</div>
                <div className="v">{overview.jobsToday}</div>
                <div className="s">across all shops</div>
              </div>
              <div className="stat">
                <div className="k">Storage used</div>
                <div className="v" style={{ fontSize: 24 }}>{fmtBytes(overview.storageTotal)}</div>
                <div className="s">{overview.filesTotal} files waiting or done</div>
              </div>
              <div className="stat">
                <div className="k">Pending renewals</div>
                <div className="v">{state.renewals.length}</div>
                <div className="s">due in 7 days or already past due</div>
              </div>
            </div>

            <div className="grid-2">
              <section className="panel">
                <div className="panel-title">
                  <h2 className="h3">Pending payments</h2>
                  <button className="btn btn-sm" type="button" onClick={() => setTab('payments')}>
                    Open payments
                  </button>
                </div>
                {pendingPayments.length === 0 ? (
                  <p className="hint">No payments are waiting for verification.</p>
                ) : (
                  <div className="stack" style={{ gap: 10 }}>
                    {pendingPayments.slice(0, 5).map((p) => (
                      <div key={p.id} className="spread" style={{ border: '1px solid var(--line)', borderRadius: 8, padding: '9px 12px' }}>
                        <div>
                          <b>{p.shop_name}</b>
                          <div className="hint">
                            {inr(p.amount)} · UTR <span className="mono">{p.upi_txn_id}</span> · {timeAgo(p.created_at)}
                          </div>
                        </div>
                        <button className="btn btn-sm btn-ink" type="button" onClick={() => setTab('payments')}>
                          Review
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="panel">
                <div className="panel-title">
                  <h2 className="h3">Renewals due (next 7 days)</h2>
                  <button className="btn btn-sm" type="button" onClick={() => setTab('shops')}>
                    Open shops
                  </button>
                </div>
                {state.renewals.length === 0 ? (
                  <p className="hint">No renewals due in the next 7 days.</p>
                ) : (
                  <div className="stack" style={{ gap: 8 }}>
                    {state.renewals.slice(0, 7).map((r) => (
                      <div key={r.id} className="spread" style={{ border: '1px solid var(--line)', borderRadius: 8, padding: '9px 12px' }}>
                        <div>
                          <b>{r.name}</b>
                          <div className="hint">Renewal date {fmtDate(r.plan_end)}</div>
                        </div>
                        <span className={tagFor(r.effective_status)}>{statusName(r.effective_status)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="grid-2">
              <section className="panel">
                <h2 className="h3" style={{ marginBottom: 12 }}>Recent activity · new shops</h2>
                {state.recentShops.length === 0 ? (
                  <p className="hint">No shops yet.</p>
                ) : (
                  <div className="stack" style={{ gap: 8 }}>
                    {state.recentShops.map((s) => (
                      <div key={s.id} className="spread">
                        <div>
                          <b>{s.name}</b>
                          <div className="hint">
                            {s.owner_name} · joined {fmtDate(s.created_at)}
                          </div>
                        </div>
                        <span className={tagFor(s.effective_status)}>{statusName(s.effective_status)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="panel">
                <h2 className="h3" style={{ marginBottom: 12 }}>Recent activity · new jobs</h2>
                {state.recentJobs.length === 0 ? (
                  <p className="hint">No jobs yet. Open the demo shop page and send one.</p>
                ) : (
                  <div className="stack" style={{ gap: 8 }}>
                    {state.recentJobs.map((j) => (
                      <div key={j.id} className="spread">
                        <div style={{ minWidth: 0 }}>
                          <b>
                            <span className="mono">{j.print_id}</span> · {j.service_name}
                          </b>
                          <div className="hint truncate">
                            {j.shop_name} · {j.file_name}
                          </div>
                        </div>
                        <span className="tag tag-soft">{j.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {tab === 'shops' && (
          <div className="stack" style={{ gap: 16 }}>
            <div className="spread">
              <div>
                <h2 className="h2" style={{ fontSize: 26 }}>Shops</h2>
                <p className="hint">Block a shop to stop its QR, customer page and dashboard. Blocked shops can still pay to re-activate.</p>
              </div>
              <button className="btn btn-ink" type="button" onClick={() => setAddOpen(true)}>
                + Add shop
              </button>
            </div>

            <div className="row row-wrap">
              <div className="grow" style={{ minWidth: 220, maxWidth: 360 }}>
                <input className="input" placeholder="Search name, owner, phone, email…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search shops" />
              </div>
              <div className="seg" role="group" aria-label="Filter by status">
                {['all', 'active', 'trial', 'grace', 'overdue', 'blocked'].map((f) => (
                  <button key={f} type="button" aria-pressed={statusFilter === f} onClick={() => setStatusFilter(f)}>
                    {f === 'all' ? 'All' : statusName(f as EffStatus)}
                  </button>
                ))}
              </div>
            </div>

            <div className="table-wrap">
              <table className="table table-wide">
                <thead>
                  <tr>
                    <th>Shop</th>
                    <th>Owner</th>
                    <th>Contact</th>
                    <th>Status</th>
                    <th>Start</th>
                    <th>Renewal</th>
                    <th>Jobs</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredShops.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', color: 'var(--muted)', padding: 28 }}>
                        No shops match this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredShops.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <b>{s.name}</b>
                          <div className="hint mono">/{s.slug}</div>
                        </td>
                        <td>{s.owner_name}</td>
                        <td>
                          <div>{s.phone}</div>
                          <div className="hint">{s.email}</div>
                        </td>
                        <td>
                          <span className={tagFor(s.effective_status)}>{s.status_label}</span>
                        </td>
                        <td>{fmtDate(s.plan_start)}</td>
                        <td>{fmtDate(s.plan_end)}</td>
                        <td>
                          <div>{s.jobs_total} total</div>
                          <div className="hint">{s.jobs_today} today</div>
                        </td>
                        <td>
                          <div className="row row-wrap" style={{ gap: 6 }}>
                            <button className="btn btn-sm" type="button" onClick={() => setViewShop(s)}>
                              View
                            </button>
                            <button className="btn btn-sm" type="button" onClick={() => openEdit(s)}>
                              Edit
                            </button>
                            {s.plan_status === 'blocked' || s.effective_status === 'blocked' ? (
                              <button
                                className="btn btn-sm btn-yellow"
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  if (window.confirm(`Unblock ${s.name}? If the plan has ended, 30 days are added.`)) {
                                    run(() => apiCall(`/api/admin/shops/${s.id}`, { method: 'PATCH', body: { action: 'unblock' } }).then(() => undefined), `${s.name} unblocked.`);
                                  }
                                }}
                              >
                                Unblock
                              </button>
                            ) : (
                              <button
                                className="btn btn-sm"
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  if (window.confirm(`Block ${s.name}? Its QR and customer page stop working.`)) {
                                    run(() => apiCall(`/api/admin/shops/${s.id}`, { method: 'PATCH', body: { action: 'block' } }).then(() => undefined), `${s.name} blocked.`);
                                  }
                                }}
                              >
                                Block
                              </button>
                            )}
                            <button
                              className="btn btn-sm btn-ghost"
                              style={{ color: 'var(--red)' }}
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                if (window.confirm(`Delete ${s.name} permanently? All its users, jobs, files and payments are removed.`)) {
                                  run(() => apiCall(`/api/admin/shops/${s.id}`, { method: 'PATCH', body: { action: 'delete' } }).then(() => undefined), `${s.name} deleted.`);
                                }
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'payments' && (
          <div className="stack" style={{ gap: 18 }}>
            <section className="panel">
              <div className="panel-title">
                <div>
                  <h2 className="h3">UPI setup</h2>
                  <p className="hint">This UPI ID is shown in every shop&apos;s Pay screen. Money comes straight to this account; you verify it and mark payments here.</p>
                </div>
              </div>
              {settingsForm && (
                <form
                  className="row row-wrap"
                  style={{ alignItems: 'flex-end' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveSettings(e);
                  }}
                >
                  <div className="field" style={{ minWidth: 220 }}>
                    <label htmlFor="upi-id">UPI ID</label>
                    <input
                      id="upi-id"
                      className="input mono"
                      value={settingsForm.admin_upi_id}
                      onChange={(e) => setSettingsForm({ ...settingsForm, admin_upi_id: e.target.value })}
                      placeholder="name@bank"
                    />
                  </div>
                  <div className="field" style={{ minWidth: 200 }}>
                    <label htmlFor="upi-name">Account holder name</label>
                    <input
                      id="upi-name"
                      className="input"
                      value={settingsForm.admin_upi_name}
                      onChange={(e) => setSettingsForm({ ...settingsForm, admin_upi_name: e.target.value })}
                      placeholder="Name shown in UPI apps"
                    />
                  </div>
                  <button className="btn btn-ink" type="submit" disabled={busy}>
                    Save UPI details
                  </button>
                </form>
              )}
            </section>

            <section className="panel">
              <div className="panel-title">
                <h2 className="h3">Payments waiting for verification</h2>
                <span className="tag tag-yellow">{pendingPayments.length} pending</span>
              </div>
              {pendingPayments.length === 0 ? (
                <p className="hint">Nothing pending. New shop payments show up here with their UTR.</p>
              ) : (
                <div className="jobs-grid">
                  {pendingPayments.map((p) => {
                    const shop = state.shops.find((s) => s.id === p.shop_id);
                    return (
                      <article key={p.id} className="job" style={{ borderLeft: '7px solid var(--butter)' }}>
                        <div className="job-head">
                          <div>
                            <div className="eyebrow" style={{ fontSize: 10 }}>
                              UTR
                            </div>
                            <div className="job-pid" style={{ fontSize: 15 }}>{p.upi_txn_id || '—'}</div>
                          </div>
                          <span className="tag tag-yellow">{inr(p.amount)}</span>
                        </div>
                        <div className="job-body">
                          <div className="job-file">{p.shop_name}</div>
                          <div className="job-meta">
                            {shop ? `Plan ends ${fmtDate(shop.plan_end)} · ${shop.status_label}` : ''}
                          </div>
                          {p.note && <div className="job-note">Note: {p.note}</div>}
                          <div className="job-meta">Submitted {fmtDateTime(p.created_at)}</div>
                        </div>
                        <div className="job-actions">
                          <button
                            className="btn btn-sm btn-ink"
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              if (window.confirm(`Accept ${inr(p.amount)} from ${p.shop_name}? Their plan becomes active for 30 days from today.`)) {
                                run(() => apiCall(`/api/admin/payments/${p.id}`, { method: 'PATCH', body: { action: 'accept' } }).then(() => undefined), `Payment accepted. ${p.shop_name} is active for 30 days.`);
                              }
                            }}
                          >
                            Accept · start 30 days
                          </button>
                          <button
                            className="btn btn-sm btn-danger"
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              if (window.confirm(`Decline this payment from ${p.shop_name}? Grace access is removed and the shop is blocked after grace.`)) {
                                run(() => apiCall(`/api/admin/payments/${p.id}`, { method: 'PATCH', body: { action: 'decline' } }).then(() => undefined), 'Payment declined.');
                              }
                            }}
                          >
                            Decline
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="panel">
              <h2 className="h3" style={{ marginBottom: 12 }}>Transaction history</h2>
              <div className="table-wrap">
                <table className="table table-wide">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Shop</th>
                      <th>Amount</th>
                      <th>UTR / ref</th>
                      <th>Note</th>
                      <th>Status</th>
                      <th>Verified</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.payments.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>
                          No payments yet.
                        </td>
                      </tr>
                    ) : (
                      state.payments.map((p) => (
                        <tr key={p.id}>
                          <td>{fmtDate(p.created_at)}</td>
                          <td>
                            <b>{p.shop_name}</b>
                          </td>
                          <td style={{ fontWeight: 700 }}>{inr(p.amount)}</td>
                          <td className="mono" style={{ fontSize: 13 }}>{p.upi_txn_id || '—'}</td>
                          <td style={{ maxWidth: 200, overflowWrap: 'anywhere' }}>{p.note || '—'}</td>
                          <td>
                            {p.status === 'verified' ? <span className="tag tag-green">Verified</span> : p.status === 'declined' ? <span className="tag tag-red">Declined</span> : <span className="tag tag-yellow">Pending</span>}
                          </td>
                          <td>{p.verified_at ? fmtDate(p.verified_at) : '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === 'settings' && settingsForm && (
          <div className="stack" style={{ gap: 18 }}>
            <form onSubmit={saveSettings}>
              <section className="panel">
                <h2 className="h3" style={{ marginBottom: 14 }}>Subscription & billing</h2>
                <div className="grid-3">
                  <div className="field">
                    <label htmlFor="set-price">Subscription price (₹ / month)</label>
                    <input id="set-price" className="input" type="number" min={0} step="1" value={settingsForm.subscription_price} onChange={(e) => setSettingsForm({ ...settingsForm, subscription_price: e.target.value })} />
                    <span className="hint">Applies to new payments and shown as MRR for active shops.</span>
                  </div>
                  <div className="field">
                    <label htmlFor="set-grace">Grace days after renewal</label>
                    <input id="set-grace" className="input" type="number" min={0} max={30} value={settingsForm.grace_days} onChange={(e) => setSettingsForm({ ...settingsForm, grace_days: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="set-block">Auto-block after (days unpaid)</label>
                    <input id="set-block" className="input" type="number" min={0} max={60} value={settingsForm.block_days} onChange={(e) => setSettingsForm({ ...settingsForm, block_days: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="set-trial">Free trial days (new shops)</label>
                    <input id="set-trial" className="input" type="number" min={0} max={60} value={settingsForm.trial_days} onChange={(e) => setSettingsForm({ ...settingsForm, trial_days: e.target.value })} />
                  </div>
                </div>
              </section>

              <section className="panel">
                <h2 className="h3" style={{ marginBottom: 14 }}>Feature toggles</h2>
                <div className="stack" style={{ gap: 14 }}>
                  <label className="switch">
                    <input type="checkbox" checked={settingsForm.feature_autocrop} onChange={(e) => setSettingsForm({ ...settingsForm, feature_autocrop: e.target.checked })} />
                    <span>
                      Photo auto-crop tool
                      <span className="hint" style={{ display: 'block', fontWeight: 400 }}>Passport, Aadhaar and ID crop on the customer page.</span>
                    </span>
                  </label>
                  <label className="switch">
                    <input type="checkbox" checked={settingsForm.feature_reports} onChange={(e) => setSettingsForm({ ...settingsForm, feature_reports: e.target.checked })} />
                    <span>
                      Shop reports
                      <span className="hint" style={{ display: 'block', fontWeight: 400 }}>Monthly jobs, revenue estimate and peak time.</span>
                    </span>
                  </label>
                  <label className="switch">
                    <input type="checkbox" checked={settingsForm.feature_estimates} onChange={(e) => setSettingsForm({ ...settingsForm, feature_estimates: e.target.checked })} />
                    <span>
                      Price estimates for customers
                      <span className="hint" style={{ display: 'block', fontWeight: 400 }}>Shops can also hide estimates per shop from their settings.</span>
                    </span>
                  </label>
                </div>
                <div style={{ marginTop: 18 }}>
                  <button className="btn btn-ink" type="submit" disabled={busy}>
                    {busy ? 'Saving…' : 'Save global settings'}
                  </button>
                </div>
              </section>
            </form>

            <section className="panel">
              <div className="panel-title">
                <h2 className="h3">Storage usage</h2>
                <span className="tag tag-soft">{fmtBytes(overview.storageTotal)} · {overview.filesTotal} files</span>
              </div>
              <div className="table-wrap">
                <table className="table table-wide">
                  <thead>
                    <tr>
                      <th>Shop</th>
                      <th>Files</th>
                      <th>Storage</th>
                      <th>Last job</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.shops.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <b>{s.name}</b>
                        </td>
                        <td>{s.files}</td>
                        <td>{fmtBytes(s.storage_bytes)}</td>
                        <td>{s.last_job_at ? `${fmtDateTime(s.last_job_at)} (${timeAgo(s.last_job_at)})` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="panel">
              <div className="panel-title">
                <h2 className="h3">Messages from shops</h2>
                <span className="tag tag-soft">{unreadMessages} unread</span>
              </div>
              {state.messages.length === 0 ? (
                <p className="hint">No messages from shops yet.</p>
              ) : (
                <div className="stack" style={{ gap: 10 }}>
                  {state.messages.map((m) => (
                    <div key={m.id} style={{ border: '1.5px solid var(--ink)', borderRadius: 10, padding: '12px 14px', background: m.read ? 'var(--card)' : 'var(--butter-soft)' }}>
                      <div className="spread">
                        <b>{m.shop_name}</b>
                        <span className="hint">{fmtDateTime(m.created_at)}</span>
                      </div>
                      <p style={{ margin: '6px 0 10px', overflowWrap: 'anywhere' }}>{m.body}</p>
                      <button
                        className="btn btn-sm"
                        type="button"
                        disabled={busy}
                        onClick={() => run(() => apiCall(`/api/admin/messages/${m.id}`, { method: 'PATCH', body: { read: !m.read } }).then(() => undefined))}
                      >
                        {m.read ? 'Mark unread' : 'Mark read'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* add shop modal */}
      {addOpen && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="add-shop-title">
          <div className="dialog">
            <h2 className="h2" id="add-shop-title" style={{ fontSize: 26, marginBottom: 6 }}>
              Add a shop
            </h2>
            <p className="hint" style={{ marginBottom: 16 }}>
              The owner logs in with this email and password. A trial starts today with the default services and prices.
            </p>
            <form className="stack" onSubmit={submitAdd}>
              <div className="field">
                <label htmlFor="add-name">Shop name</label>
                <input id="add-name" className="input" value={addForm.shopName} onChange={(e) => setAddForm({ ...addForm, shopName: e.target.value })} required maxLength={80} />
              </div>
              <div className="field">
                <label htmlFor="add-owner">Owner name</label>
                <input id="add-owner" className="input" value={addForm.ownerName} onChange={(e) => setAddForm({ ...addForm, ownerName: e.target.value })} required maxLength={80} />
              </div>
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="field">
                  <label htmlFor="add-phone">Mobile</label>
                  <input id="add-phone" className="input" value={addForm.phone} onChange={(e) => setAddForm({ ...addForm, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} required inputMode="numeric" />
                </div>
                <div className="field">
                  <label htmlFor="add-plan">Plan</label>
                  <select id="add-plan" className="select" value={addForm.plan} onChange={(e) => setAddForm({ ...addForm, plan: e.target.value })}>
                    <option value="trial">7-day free trial</option>
                    <option value="active">Paid · 30 days</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="add-email">Login email</label>
                <input id="add-email" type="email" className="input" value={addForm.email} onChange={(e) => setAddForm({ ...addForm, email: e.target.value })} required />
              </div>
              <div className="field">
                <label htmlFor="add-pass">Password</label>
                <input id="add-pass" className="input mono" value={addForm.password} onChange={(e) => setAddForm({ ...addForm, password: e.target.value })} required minLength={6} />
                <span className="hint">Share this with the owner. They can use it on the Shop login tab.</span>
              </div>
              {formError && (
                <div className="error-text" role="alert">
                  {formError}
                </div>
              )}
              <div className="row">
                <button className="btn btn-ink" type="submit" disabled={busy}>
                  Create shop
                </button>
                <button className="btn" type="button" onClick={() => setAddOpen(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* view shop modal */}
      {viewShop && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="view-shop-title">
          <div className="dialog dialog-wide">
            <div className="spread" style={{ marginBottom: 14 }}>
              <div>
                <h2 className="h2" id="view-shop-title" style={{ fontSize: 26 }}>
                  {viewShop.name}
                </h2>
                <div className="hint mono">/s/{viewShop.slug}</div>
              </div>
              <span className={tagFor(viewShop.effective_status)}>{viewShop.status_label}</span>
            </div>
            <div className="grid-2" style={{ gap: 14 }}>
              <div>
                <div className="label">Owner</div>
                <div>{viewShop.owner_name}</div>
              </div>
              <div>
                <div className="label">Phone</div>
                <div>{viewShop.phone}</div>
              </div>
              <div>
                <div className="label">Email</div>
                <div style={{ overflowWrap: 'anywhere' }}>{viewShop.email}</div>
              </div>
              <div>
                <div className="label">Plan status (stored)</div>
                <div>{viewShop.plan_status}</div>
              </div>
              <div>
                <div className="label">Subscription start</div>
                <div>{fmtDate(viewShop.plan_start)}</div>
              </div>
              <div>
                <div className="label">Renewal date</div>
                <div>{fmtDate(viewShop.plan_end)}</div>
              </div>
              <div>
                <div className="label">Grace access until</div>
                <div>{viewShop.grace_until ? fmtDateTime(viewShop.grace_until) : '—'}</div>
              </div>
              <div>
                <div className="label">Printer</div>
                <div>{viewShop.printer_status}</div>
              </div>
              <div>
                <div className="label">Jobs</div>
                <div>
                  {viewShop.jobs_total} total · {viewShop.jobs_today} today
                </div>
              </div>
              <div>
                <div className="label">Storage</div>
                <div>
                  {fmtBytes(viewShop.storage_bytes)} · {viewShop.files} files
                </div>
              </div>
              <div>
                <div className="label">Last job</div>
                <div>{viewShop.last_job_at ? fmtDateTime(viewShop.last_job_at) : '—'}</div>
              </div>
              <div>
                <div className="label">Joined</div>
                <div>{fmtDate(viewShop.created_at)}</div>
              </div>
            </div>
            <hr className="divider" style={{ margin: '18px 0' }} />
            <div className="row row-wrap">
              <a className="btn btn-sm" href={`/s/${viewShop.slug}`} target="_blank" rel="noreferrer">
                Open customer page ↗
              </a>
              <button
                className="btn btn-sm btn-yellow"
                type="button"
                disabled={busy}
                onClick={() => {
                  run(() => apiCall(`/api/admin/shops/${viewShop.id}`, { method: 'PATCH', body: { action: 'extend' } }).then(() => undefined), `30 days added to ${viewShop.name}.`);
                  setViewShop(null);
                }}
              >
                Add 30 days · mark paid
              </button>
              <button
                className="btn btn-sm"
                type="button"
                onClick={() => {
                  const s = viewShop;
                  setViewShop(null);
                  openEdit(s);
                }}
              >
                Edit shop
              </button>
              <button className="btn btn-sm btn-ghost" type="button" onClick={() => setViewShop(null)} style={{ marginLeft: 'auto' }}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* edit shop modal */}
      {editShop && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="edit-shop-title">
          <div className="dialog dialog-wide">
            <h2 className="h2" id="edit-shop-title" style={{ fontSize: 26, marginBottom: 14 }}>
              Edit {editShop.name}
            </h2>
            <form className="stack" onSubmit={submitEdit}>
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="field">
                  <label htmlFor="edit-name">Shop name</label>
                  <input id="edit-name" className="input" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required />
                </div>
                <div className="field">
                  <label htmlFor="edit-owner">Owner name</label>
                  <input id="edit-owner" className="input" value={editForm.owner_name} onChange={(e) => setEditForm({ ...editForm, owner_name: e.target.value })} required />
                </div>
                <div className="field">
                  <label htmlFor="edit-phone">Phone</label>
                  <input id="edit-phone" className="input" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} />
                </div>
                <div className="field">
                  <label htmlFor="edit-email">Email (login)</label>
                  <input id="edit-email" type="email" className="input" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} required />
                </div>
                <div className="field">
                  <label htmlFor="edit-plan">Plan status</label>
                  <select id="edit-plan" className="select" value={editForm.plan_status} onChange={(e) => setEditForm({ ...editForm, plan_status: e.target.value })}>
                    <option value="active">Active</option>
                    <option value="trial">Trial</option>
                    <option value="blocked">Blocked</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="edit-start">Subscription start</label>
                  <input id="edit-start" type="date" className="input" value={editForm.plan_start} onChange={(e) => setEditForm({ ...editForm, plan_start: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="edit-end">Renewal date</label>
                  <input id="edit-end" type="date" className="input" value={editForm.plan_end} onChange={(e) => setEditForm({ ...editForm, plan_end: e.target.value })} />
                </div>
              </div>
              <label className="switch">
                <input type="checkbox" checked={editForm.clear_grace} onChange={(e) => setEditForm({ ...editForm, clear_grace: e.target.checked })} />
                <span>Clear pending-payment grace access</span>
              </label>
              <div className="row">
                <button className="btn btn-ink" type="submit" disabled={busy}>
                  Save changes
                </button>
                <button className="btn" type="button" onClick={() => setEditShop(null)}>
                  Cancel
                </button>
              </div>
            </form>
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
