'use client';

import { useState } from 'react';

type Mode = 'login' | 'signup' | 'admin';

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export default function AuthForm({ initial, googleNotice = '' }: { initial: string; googleNotice?: string }) {
  const [mode, setMode] = useState<Mode>(initial === 'signup' || initial === 'admin' ? initial : 'login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');

  function switchMode(m: Mode) {
    setMode(m);
    setError('');
    setEmail('');
    setPassword('');
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'signup') {
        const res = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ shopName, ownerName, phone, email, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not create the account.');
        window.location.href = data.redirect || '/shop';
        return;
      }
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Login failed.');
      if (mode === 'admin') {
        if (data.role !== 'admin') {
          await fetch('/api/auth/logout', { method: 'POST' });
          throw new Error('This account is not an admin.');
        }
        window.location.href = '/administrator-access';
        return;
      }
      if (data.role === 'admin') {
        window.location.href = '/administrator-access';
        return;
      }
      window.location.href = data.redirect || '/shop';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-side">
        <a className="l-logo" href="/">
          <span className="l-logo-mark">PM</span>
          Print Mitra
        </a>
        <div>
          <h2>
            {mode === 'signup' ? 'Start your 7-day free trial.' : mode === 'admin' ? 'Admin login.' : 'Welcome back to the counter.'}
          </h2>
          <p style={{ marginTop: 16, fontSize: 17, maxWidth: 420, fontWeight: 500 }}>
            {mode === 'signup'
              ? 'Add your shop, get a QR poster, and take your first job from a customer phone in minutes.'
              : mode === 'admin'
                ? 'Manage shops, payments and platform settings.'
                : 'See live jobs, print, set prices and manage your subscription.'}
          </p>
        </div>
        {mode !== 'admin' ? (
          <div style={{ fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 700, letterSpacing: '0.04em', maxWidth: 360 }}>
            DEMO SHOP: shop@demo.in / demo123
          </div>
        ) : (
          <div />
        )}
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          {mode !== 'admin' && (
            <div className="auth-switch" role="tablist" aria-label="Log in or create a shop account">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={mode === 'login' ? 'on' : ''}
                onClick={() => switchMode('login')}
              >
                <span className="auth-switch-t">Log in</span>
                <span className="auth-switch-d">I already have a shop</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                className={mode === 'signup' ? 'on' : ''}
                onClick={() => switchMode('signup')}
              >
                <span className="auth-switch-t">Create shop</span>
                <span className="auth-switch-d">New here · 7-day free trial</span>
              </button>
            </div>
          )}

          <h1 className="h2" style={{ marginBottom: 6 }}>
            {mode === 'signup' ? 'Create your shop account' : mode === 'admin' ? 'Admin panel login' : 'Log in to your shop'}
          </h1>
          <p className="muted" style={{ marginBottom: 22 }}>
            {mode === 'signup'
              ? 'Trial starts right away. No card needed.'
              : mode === 'admin'
                ? 'This page is private. Use the admin email and password.'
                : 'Use the email and password you signed up with.'}
          </p>

          {googleNotice && (
            <div className="banner banner-yellow" role="alert" style={{ marginBottom: 16 }}>
              <span className="grow">{googleNotice}</span>
            </div>
          )}

          {mode === 'signup' && (
            <>
              <a className="btn btn-block google-btn" href="/api/auth/google">
                <GoogleMark />
                Continue with Google
              </a>
              <div className="auth-or" style={{ margin: '18px 0' }}>
                or sign up with email
              </div>
            </>
          )}

          <form className="stack" onSubmit={submit}>
            {mode === 'signup' && (
              <>
                <div className="field">
                  <label htmlFor="shopName">Shop name</label>
                  <input id="shopName" className="input" value={shopName} onChange={(e) => setShopName(e.target.value)} placeholder="e.g. Verma Cyber Cafe" required maxLength={80} />
                </div>
                <div className="field">
                  <label htmlFor="ownerName">Owner name</label>
                  <input id="ownerName" className="input" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Your full name" required maxLength={80} />
                </div>
                <div className="field">
                  <label htmlFor="phone">Mobile number</label>
                  <input id="phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" placeholder="10-digit mobile" required />
                </div>
              </>
            )}
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
                required
                minLength={mode === 'signup' ? 6 : undefined}
              />
            </div>

            {error && (
              <div className="error-text" role="alert">
                {error}
              </div>
            )}

            <button className="btn btn-ink btn-block" type="submit" disabled={busy}>
              {busy ? 'Please wait…' : mode === 'signup' ? 'Create my shop account' : 'Log in to my shop'}
            </button>
          </form>

          {mode !== 'admin' && (
            <p className="auth-alt">
              {mode === 'login' ? 'New to Print Mitra?' : 'Already have a shop account?'}{' '}
              <button type="button" onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}>
                {mode === 'login' ? 'Create a shop account →' : 'Log in instead →'}
              </button>
            </p>
          )}

          <p className="hint" style={{ marginTop: 18 }}>
            {mode !== 'admin' && (
              <>
                Customer? <a href="/s/sharma-digital">Open the demo shop page</a> to send a print job. <br />
              </>
            )}
            <a href="/">← Back to home</a>
          </p>
        </div>
      </main>
    </div>
  );
}
