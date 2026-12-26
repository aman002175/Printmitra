'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fmtDate, fmtDateTime, inr } from '@/lib/format';
import { api, statusTagClass, statusText, type PublicJob, type ShopInfo, type ShopState } from './shop/types';
import JobsTab from './shop/JobsTab';
import ServicesTab from './shop/ServicesTab';
import QrTab from './shop/QrTab';
import ReportsTab from './shop/ReportsTab';
import SubscriptionTab, { PayPanel } from './shop/SubscriptionTab';
import SettingsTab from './shop/SettingsTab';
import ShopSetupModal from './shop/ShopSetupModal';

type Tab = 'jobs' | 'services' | 'qr' | 'reports' | 'subscription' | 'settings';

function TabIcon({ id }: { id: Tab }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  switch (id) {
    case 'jobs':
      return (
        <svg {...common}>
          <path d="M6 9V3h12v6" />
          <rect x="3" y="9" width="18" height="8" rx="2" />
          <path d="M6 17h12v4H6zM7 13h2M15 13h2" />
        </svg>
      );
    case 'services':
      return (
        <svg {...common}>
          <path d="M20.6 13.4 12 22 2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8Z" />
          <circle cx="7.5" cy="7.5" r="1.5" />
        </svg>
      );
    case 'qr':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <path d="M14 14h3v3h-3zM20 14h1M14 20h3M20 17v4" />
        </svg>
      );
    case 'reports':
      return (
        <svg {...common}>
          <path d="M3 20h18" />
          <path d="M6 20v-7M11 20V6M16 20v-10M21 20v-4" />
        </svg>
      );
    case 'subscription':
      return (
        <svg {...common}>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M2 10h20M6 15h4" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1" />
        </svg>
      );
  }
}

export default function ShopDashboard({ setup = false }: { setup?: boolean }) {
  const [state, setState] = useState<ShopState | null>(null);
  const [jobs, setJobs] = useState<PublicJob[]>([]);
  const [tab, setTab] = useState<Tab>('jobs');
  const [toastMsg, setToastMsg] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [busyId, setBusyId] = useState<number | null>(null);
  const [trialPopup, setTrialPopup] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [setupOpen, setSetupOpen] = useState(setup);
  const [setupDismissed, setSetupDismissed] = useState(false);

  const knownRef = useRef<Set<number> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trialShownRef = useRef(false);
  const audioRef = useRef<AudioContext | null>(null);

  const playPing = useCallback(() => {
    const ctx = audioRef.current;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const t = ctx.currentTime;
      [880, 1174.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = t + i * 0.16;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.22, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.18);
      });
    } catch {
      // ignore audio errors
    }
  }, []);

  // unlock the job sound after the first tap or key press
  useEffect(() => {
    const unlock = () => {
      try {
        if (!audioRef.current) {
          const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (AC) audioRef.current = new AC();
        }
        audioRef.current?.resume().catch(() => undefined);
      } catch {
        // ignore
      }
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(''), 2800);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = (await api('/api/shop/state')) as unknown as ShopState;
      setState(data);
      setJobs(data.jobs);
      knownRef.current = new Set(data.jobs.map((j) => j.id));
      setLoadError('');
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load the dashboard.');
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // refresh done/paid lists when coming back from the print tab
  useEffect(() => {
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  // live polling for new jobs
  useEffect(() => {
    const poll = async () => {
      if (!knownRef.current) return;
      try {
        const res = await fetch('/api/shop/jobs');
        if (!res.ok) return;
        const data = (await res.json()) as { jobs: PublicJob[] };
        const list = data.jobs || [];
        const known = knownRef.current;
        let fresh = 0;
        for (const j of list) {
          if (known && !known.has(j.id)) {
            fresh += 1;
            showToast(`New job ${j.print_id} · ${j.service_name}`);
          }
        }
        if (fresh > 0) playPing();
        knownRef.current = new Set(list.map((j) => j.id));
        setJobs(list);
      } catch {
        // ignore network blips
      }
    };
    const pollId = setInterval(poll, 2500);
    const nowId = setInterval(() => setNow(Date.now()), 15000);
    return () => {
      clearInterval(pollId);
      clearInterval(nowId);
    };
  }, [showToast, playPing]);

  // browser tab count for waiting jobs
  const newJobCount = jobs.filter((j) => j.status === 'new').length;
  useEffect(() => {
    const base = 'Print Mitra · Shop dashboard';
    document.title = newJobCount > 0 ? `(${newJobCount}) New job${newJobCount === 1 ? '' : 's'} · Print Mitra` : base;
    return () => {
      document.title = base;
    };
  }, [newJobCount]);

  // trial popup when 3 days or fewer remain
  useEffect(() => {
    if (!state) return;
    if (state.status === 'trial' && state.daysLeft <= 3 && state.daysLeft >= 0 && !trialShownRef.current) {
      const graceOk = state.shop.grace_until ? new Date(state.shop.grace_until).getTime() > now : false;
      if (!(now > new Date(state.shop.plan_end).getTime() && !graceOk)) {
        trialShownRef.current = true;
        setTrialPopup(true);
      }
    }
  }, [state, now]);

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  function openFile(id: number) {
    window.open(`/api/jobs/${id}/file`, '_blank', 'noopener');
  }

  function closeSetup() {
    setSetupOpen(false);
    setSetupDismissed(true);
    if (typeof window !== 'undefined' && window.location.search.includes('setup=1')) {
      window.history.replaceState(null, '', '/shop');
    }
  }

  async function jobAction(id: number, action: string, extra?: Record<string, unknown>) {
    // open the print view inside the click so the browser allows a new tab
    let popup: Window | null = null;
    if (action === 'print') popup = window.open(`/print/${id}`, '_blank');
    if (action === 'reprint') popup = window.open('about:blank', '_blank');

    setBusyId(id);
    try {
      const data = await api(`/api/shop/jobs/${id}`, { method: 'PATCH', body: { action, ...extra } });
      if (action === 'delete') {
        setJobs((prev) => prev.filter((j) => j.id !== id));
        setState((prev) => (prev ? { ...prev, doneJobs: prev.doneJobs.filter((j) => j.id !== id) } : prev));
        knownRef.current?.delete(id);
        showToast('Job deleted. File removed.');
      } else if (action === 'done') {
        const job = data.job as PublicJob | null;
        setJobs((prev) => prev.filter((j) => j.id !== id));
        knownRef.current?.delete(id);
        if (job) {
          setState((prev) => (prev ? { ...prev, doneJobs: [job, ...prev.doneJobs.filter((j) => j.id !== id)].slice(0, 15) } : prev));
        }
        showToast(
          job && job.paid_amount > 0
            ? `Job done · ${inr(job.paid_amount)} added to today's collection.`
            : 'Job marked done. File cleans up in 10 minutes.'
        );
      } else if (action === 'reprint') {
        const job = data.job as PublicJob;
        setJobs((prev) => [job, ...prev]);
        knownRef.current?.add(job.id);
        const url = `/print/${job.id}`;
        if (popup) popup.location.href = url;
        else window.open(url, '_blank', 'noopener');
        showToast(`Re-printed as ${job.print_id}.`);
      } else if (action === 'print') {
        const job = data.job as PublicJob | null;
        if (job) setJobs((prev) => prev.map((j) => (j.id === id ? job : j)));
        if (!popup) window.location.href = `/print/${id}`;
      } else {
        const job = data.job as PublicJob | null;
        if (job) {
          setJobs((prev) => prev.map((j) => (j.id === id ? job : j)));
          setState((prev) => (prev ? { ...prev, doneJobs: prev.doneJobs.map((j) => (j.id === id ? job : j)) } : prev));
        }
        if (action === 'printed') showToast('Marked printed. Hand it over, then press Done.');
        if (action === 'problem') showToast('Problem flagged. Cleanup is paused.');
        if (action === 'unproblem') showToast('Problem cleared. Cleanup resumed.');
        if (action === 'paid') showToast(`Payment ${inr(job?.paid_amount || 0)} recorded in today's collection.`);
        if (action === 'unpaid') showToast('Payment removed from collection.');
      }
    } catch (e) {
      if (popup && !popup.closed) popup.close();
      showToast(e instanceof Error ? e.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  }

  function updateShop(shop: ShopInfo) {
    setState((prev) => (prev ? { ...prev, shop } : prev));
  }

  if (!state) {
    if (loadError) {
      return (
        <div className="dash">
          <div className="empty" style={{ margin: '80px auto', maxWidth: 520 }}>
            <div className="big">Could not load the dashboard</div>
            <p>{loadError}</p>
            <button className="btn btn-sm" onClick={() => refresh()}>
              Try again
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="dash" aria-busy="true" aria-label="Loading dashboard">
        <header className="dash-top">
          <div className="wrap dash-top-in">
            <span className="dash-brand">
              <span className="l-logo-mark">PM</span>
              Print Mitra
            </span>
          </div>
        </header>
        <div className="dash-shell">
          <aside className="dash-side">
            <div className="dash-nav">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <span key={i} className="skl skl-nav" />
              ))}
            </div>
          </aside>
          <main className="dash-main">
            <div className="wrap dash-body">
              <span className="skl skl-line" style={{ width: 240, marginBottom: 18 }} />
              <div className="jobs-grid">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="skl skl-card" />
                ))}
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const { shop, status, globals } = state;
  const planEndMs = new Date(shop.plan_end).getTime();
  const graceUntilMs = shop.grace_until ? new Date(shop.grace_until).getTime() : 0;
  const blocked = status === 'blocked';
  const pastDue = now > planEndMs && !(graceUntilMs > now);
  const showPaywall = blocked || pastDue;
  const pending = state.payments.find((p) => p.status === 'pending');
  const customerUrl = `/s/${shop.slug}?k=${shop.qr_token}`;
  const price = globals.subscription_price;
  const showSetup = !setupDismissed && (setupOpen || !shop.phone.trim());

  const tabs: Array<{ id: Tab; label: string; short: string; badge?: string | number }> = [
    { id: 'jobs', label: 'Live jobs', short: 'Jobs', badge: jobs.length || undefined },
    { id: 'services', label: 'Prices & services', short: 'Prices' },
    { id: 'qr', label: 'QR poster', short: 'QR' },
    { id: 'reports', label: 'Reports', short: 'Reports' },
    { id: 'subscription', label: 'Subscription', short: 'Plan', badge: pending ? '…' : pastDue || blocked ? '!' : undefined },
    { id: 'settings', label: 'Settings', short: 'Settings' },
  ];

  return (
    <div className="dash">
      <header className="dash-top">
        <div className="wrap dash-top-in">
          <a className="dash-brand" href="/shop">
            <span className="l-logo-mark">PM</span>
            Print Mitra
          </a>
          <span className="dash-shop">
            {shop.name} · <span className="mono" style={{ fontSize: 12 }}>/{shop.slug}</span>
          </span>
          <div className="dash-user">
            <span className="dash-owner">{shop.owner_name}</span>
            <a className="btn btn-ghost btn-sm" href={customerUrl} target="_blank" rel="noreferrer">
              Customer page ↗
            </a>
            <button className="btn btn-ghost btn-sm" onClick={logout} type="button">
              Log out
            </button>
          </div>
        </div>
      </header>

      <div className="dash-shell">
        <aside className="dash-side">
          <nav className="dash-nav" role="tablist" aria-label="Shop dashboard sections">
            <div className="dash-nav-label">Shop menu</div>
            {tabs.map((t) => (
              <button key={t.id} role="tab" aria-label={t.label} aria-selected={tab === t.id} onClick={() => setTab(t.id)} type="button">
                <span className="dash-nav-ico">
                  <TabIcon id={t.id} />
                </span>
                <span className="dash-nav-txt">{t.label}</span>
                <span className="dash-nav-short">{t.short}</span>
                {t.badge !== undefined && <span className="count">{t.badge}</span>}
              </button>
            ))}
          </nav>
          <div className="dash-side-foot">
            <span className={statusTagClass(status)}>{statusText(status)}</span>
            <p className="hint">Use the QR poster tab to print a counter poster with your customer link.</p>
          </div>
        </aside>

        <main className="dash-main">
          <div className="wrap dash-body">
            {/* top banners */}
            {!showPaywall && shop.printer_status === 'ok' && status === 'active' && !pending && (
              <div className="dash-status-row">
                <span className={statusTagClass(status)}>{statusText(status)}</span>
                <span className="hint">
                  Plan renews on <b>{fmtDate(shop.plan_end)}</b> ({state.daysLeft} day{state.daysLeft === 1 ? '' : 's'} left) · {inr(price)}/month
                </span>
              </div>
            )}

            {!showPaywall && shop.printer_status !== 'ok' && (
              <div className={`banner ${shop.printer_status === 'off' ? 'banner-red' : 'banner-dark'}`}>
                <span className="grow">
                  <b>Printer is {shop.printer_status === 'off' ? 'OFF' : 'BUSY'}.</b>{' '}
                  {shop.printer_note ? `${shop.printer_note}. ` : ''}
                  Customers can still send jobs. New jobs will wait in the feed.
                </span>
                <button
                  className="btn btn-sm btn-yellow"
                  type="button"
                  onClick={async () => {
                    try {
                      await api('/api/shop/settings', { method: 'PUT', body: { printer_status: 'ok', printer_note: '' } });
                      await refresh();
                      showToast('Printer marked OK. Banner removed.');
                    } catch (e) {
                      showToast(e instanceof Error ? e.message : 'Could not update printer status.');
                    }
                  }}
                >
                  Printer is OK now
                </button>
              </div>
            )}

            {!showPaywall && (status === 'trial' || status === 'active') && pending && (
              <div className="banner banner-yellow">
                <span className="grow">
                  <b>Payment waiting for verification.</b> {inr(pending.amount)} · UTR <span className="mono">{pending.upi_txn_id}</span>. We will verify it from our UPI history.
                </span>
                <button className="btn btn-sm" type="button" onClick={() => setTab('subscription')}>
                  View subscription
                </button>
              </div>
            )}

            {!showPaywall && status === 'grace' && (
              <div className="banner banner-yellow">
                <span className="grow">
                  <b>Renewal due.</b> Your plan ended on {fmtDate(shop.plan_end)}. Pay {inr(price)} to keep the QR live.
                  {pending
                    ? ` Payment is pending verification. Access continues till ${graceUntilMs > now ? fmtDateTime(shop.grace_until) : 'we check it'}.`
                    : ' You are in the grace period. Pay before the grace ends to avoid a block.'}
                </span>
                <button className="btn btn-sm btn-ink" type="button" onClick={() => setTab('subscription')}>
                  Pay {inr(price)}
                </button>
              </div>
            )}

            {!showPaywall && status === 'overdue' && (
              <div className="banner banner-red">
                <span className="grow">
                  <b>Plan overdue.</b> Pay {inr(price)} now. The shop blocks automatically on {fmtDate(new Date(planEndMs + globals.block_days * 86400_000).toISOString())}; after that the QR and customer page stop working.
                </span>
                <button className="btn btn-sm btn-danger" type="button" onClick={() => setTab('subscription')}>
                  Pay now
                </button>
              </div>
            )}

            {!showPaywall && status === 'trial' && state.daysLeft <= 3 && (
              <div className="banner banner-yellow">
                <span className="grow">
                  <b>Trial ends in {Math.max(0, state.daysLeft)} day{state.daysLeft === 1 ? '' : 's'}.</b> Your trial ends on {fmtDate(shop.plan_end)}. Pay {inr(price)} to keep taking jobs.
                </span>
                <button className="btn btn-sm btn-ink" type="button" onClick={() => setTab('subscription')}>
                  See payment options
                </button>
              </div>
            )}

            <div key={tab} className="dash-panel">
              {tab === 'jobs' && (
                <JobsTab jobs={jobs} doneJobs={state.doneJobs} busyId={busyId} now={now} onAction={jobAction} onOpenFile={openFile} />
              )}
              {tab === 'services' && <ServicesTab services={state.services} onChanged={refresh} toast={showToast} />}
              {tab === 'qr' && <QrTab shop={shop} onShopUpdate={updateShop} toast={showToast} />}
              {tab === 'reports' && <ReportsTab enabled={globals.feature_reports} toast={showToast} />}
              {tab === 'subscription' && <SubscriptionTab state={state} onChanged={refresh} toast={showToast} />}
              {tab === 'settings' && <SettingsTab state={state} onChanged={refresh} toast={showToast} onShopSaved={updateShop} />}
            </div>
          </div>
        </main>
      </div>

      {showSetup && !showPaywall && (
        <ShopSetupModal
          shop={shop}
          onClose={closeSetup}
          onSaved={async (next) => {
            updateShop(next);
            await refresh();
            closeSetup();
            showToast('Shop details saved.');
          }}
        />
      )}

      {trialPopup && !showPaywall && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="trial-title">
          <div className="dialog">
            <span className="tag tag-yellow">Trial · {Math.max(0, state.daysLeft)} days left</span>
            <h2 className="h2" id="trial-title" style={{ margin: '12px 0 10px', fontSize: 28 }}>
              Your free trial ends in {Math.max(0, state.daysLeft)} day{state.daysLeft === 1 ? '' : 's'}.
            </h2>
            <p style={{ color: 'var(--ink-soft)', marginBottom: 18 }}>
              After {fmtDate(shop.plan_end)} the plan costs {inr(price)} a month. Pay by UPI and send us the UTR; we verify and start your 30 days.
            </p>
            <div className="row row-wrap">
              <button
                className="btn btn-ink"
                type="button"
                onClick={() => {
                  setTrialPopup(false);
                  setTab('subscription');
                }}
              >
                Pay {inr(price)} now
              </button>
              <button className="btn" type="button" onClick={() => setTrialPopup(false)}>
                Later
              </button>
            </div>
          </div>
        </div>
      )}

      {showPaywall && (
        <div className="paywall" role="dialog" aria-modal="true" aria-labelledby="paywall-title">
          <div className="paywall-card">
            <span className="tag tag-red">{blocked ? 'Shop blocked' : shop.plan_status === 'trial' ? 'Trial ended' : 'Plan ended'}</span>
            <h2 className="h2" id="paywall-title" style={{ margin: '12px 0 8px', fontSize: 30 }}>
              {blocked ? 'Pay to re-activate your shop.' : 'Pay to keep your QR live.'}
            </h2>
            <p style={{ color: 'var(--ink-soft)', marginBottom: 16 }}>
              {blocked
                ? 'Your shop is blocked, so customers cannot send new jobs and the QR shows a closed page. Send the UPI payment and UTR below. When we verify it, your shop re-activates for 30 days.'
                : `${shop.plan_status === 'trial' ? 'Your 7-day trial ended' : 'Your plan ended'} on ${fmtDate(shop.plan_end)}. Pay ${inr(price)} by UPI to keep taking customer jobs. Submitting the UTR gives you +4 days right away while we verify.`}
            </p>
            <PayPanel state={state} onChanged={refresh} toast={showToast} />
            <div className="row row-wrap" style={{ marginTop: 18 }}>
              <button className="btn btn-sm" type="button" onClick={() => refresh()}>
                I have paid · Refresh status
              </button>
              <button className="btn btn-sm btn-ghost" type="button" onClick={logout}>
                Log out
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
