'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, type ShopInfo } from './types';

type Props = {
  shop: ShopInfo;
  onShopUpdate: (shop: ShopInfo) => void;
  toast: (m: string) => void;
};

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export default function QrTab({ shop, onShopUpdate, toast }: Props) {
  const [origin, setOrigin] = useState('');
  const [qr, setQr] = useState('');
  const [busy, setBusy] = useState(false);

  const url = origin ? `${origin}/s/${shop.slug}?k=${shop.qr_token}` : '';

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    fetch(`/api/qr?text=${encodeURIComponent(url)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d.dataUrl) setQr(d.dataUrl);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [url]);

  const buildPoster = useCallback(async (): Promise<HTMLCanvasElement | null> => {
    if (!qr || !url) return null;
    const img = new Image();
    img.src = qr;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('QR image failed to load'));
    });

    const W = 900;
    const H = 1240;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // background
    ctx.fillStyle = '#ffe45c';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#121212';
    ctx.lineWidth = 10;
    ctx.strokeRect(22, 22, W - 44, H - 44);

    // header label
    ctx.fillStyle = '#121212';
    ctx.font = '700 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PRINT MITRA · QR PRINT', W / 2, 96);

    // shop name
    ctx.font = '900 64px Archivo, Arial, sans-serif';
    const lines = wrapLines(ctx, shop.name, W - 140).slice(0, 2);
    let y = 176;
    for (const line of lines) {
      ctx.fillText(line, W / 2, y);
      y += 70;
    }

    // QR card
    const cardSize = 580;
    const cardX = (W - cardSize) / 2;
    const cardY = 300;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#121212';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardSize, cardSize, 28);
    ctx.fill();
    ctx.stroke();
    ctx.drawImage(img, cardX + 45, cardY + 45, cardSize - 90, cardSize - 90);

    // tagline
    ctx.fillStyle = '#121212';
    ctx.font = '900 52px Archivo, Arial, sans-serif';
    ctx.fillText('Scan karo. File bhejo.', W / 2, 964);
    ctx.fillText('Print ho gaya.', W / 2, 1026);

    ctx.font = '600 28px Archivo, Arial, sans-serif';
    ctx.fillText('No app · No sign-up · Print ID turant', W / 2, 1086);

    // footer band
    ctx.fillStyle = '#121212';
    ctx.fillRect(22, 1130, W - 44, 88);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe45c';
    ctx.font = '700 22px monospace';
    ctx.fillText('PRINT MITRA', 60, 1183);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fffdf6';
    ctx.font = '400 20px monospace';
    ctx.fillText(url.replace(/^https?:\/\//, '').slice(0, 46), W - 60, 1183);

    return canvas;
  }, [qr, url, shop.name]);

  async function download() {
    try {
      const canvas = await buildPoster();
      if (!canvas) return;
      canvas.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `print-mitra-qr-${shop.slug}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }, 'image/png');
    } catch {
      toast('Could not create the poster image.');
    }
  }

  async function printPoster() {
    try {
      const canvas = await buildPoster();
      if (!canvas) return;
      const dataUrl = canvas.toDataURL('image/png');
      const w = window.open('', '_blank');
      if (!w) {
        toast('Allow pop-ups to print the poster.');
        return;
      }
      w.document.write(
        `<!doctype html><html><head><title>Print Mitra QR poster — ${shop.name.replace(/[<>&]/g, '')}</title><style>@page{margin:10mm}body{margin:0;display:flex;justify-content:center;background:#fff}img{max-height:100vh;max-width:100%;object-fit:contain}</style></head><body><img src="${dataUrl}" onload="setTimeout(function(){window.print()},250)"></body></html>`
      );
      w.document.close();
    } catch {
      toast('Could not open the print view.');
    }
  }

  async function regenerate() {
    if (!window.confirm('Generate a new QR? The old poster will stop working for customers.')) return;
    setBusy(true);
    try {
      const data = await api('/api/shop/qr', { method: 'POST' });
      if (data.shop) onShopUpdate(data.shop as ShopInfo);
      toast('New QR generated. Download the new poster.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not regenerate.');
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied.');
    } catch {
      toast('Copy failed. Select the link and copy it.');
    }
  }

  const whatsappShare = url
    ? `https://wa.me/?text=${encodeURIComponent(`Print karwana hai? Is link par file bhejo, koi app ya sign-up nahi:\n${url}\n— ${shop.name}`)}`
    : '';

  return (
    <div className="grid-2">
      <section className="panel">
        <div className="panel-title">
          <h2 className="h3">Your QR poster</h2>
        </div>
        <div className="poster poster-print-area">
          <div className="eyebrow" style={{ fontSize: 11 }}>PRINT MITRA · QR PRINT</div>
          <div className="poster-shop" style={{ marginTop: 8 }}>{shop.name}</div>
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="poster-qr" src={qr} alt={`QR code for ${shop.name}`} />
          ) : (
            <div className="poster-qr" style={{ display: 'grid', placeItems: 'center', color: 'var(--muted)', fontSize: 13 }}>
              Loading QR…
            </div>
          )}
          <div className="h3" style={{ fontSize: 20 }}>Scan karo. File bhejo.</div>
          <div className="h3" style={{ fontSize: 20 }}>Print ho gaya.</div>
          <div className="poster-step">No app · No sign-up · Print ID turant</div>
        </div>
        <div className="row row-wrap" style={{ marginTop: 20 }}>
          <button className="btn btn-ink btn-sm" onClick={download} disabled={!qr}>
            Download PNG
          </button>
          <button className="btn btn-sm" onClick={printPoster} disabled={!qr}>
            Print poster
          </button>
          <button className="btn btn-sm" onClick={regenerate} disabled={busy}>
            Regenerate QR
          </button>
        </div>
      </section>

      <section className="panel">
        <h2 className="h3" style={{ marginBottom: 10 }}>
          Customer link
        </h2>
        <p className="hint" style={{ marginBottom: 12 }}>
          This is what the QR opens. Paste it in WhatsApp status, Google Maps or your Instagram bio. Use the poster on your counter so walk-in customers can scan it.
        </p>
        <div className="field">
          <label htmlFor="shop-link">Shop page link</label>
          <div className="row">
            <input id="shop-link" className="input mono" readOnly value={url} style={{ fontSize: 13 }} />
            <button className="btn btn-sm" onClick={copyLink} type="button">
              Copy
            </button>
          </div>
        </div>
        {whatsappShare && (
          <div className="row row-wrap" style={{ marginTop: 12 }}>
            <a className="btn btn-sm btn-green" href={whatsappShare} target="_blank" rel="noreferrer">
              Share on WhatsApp ↗
            </a>
            <span className="hint" style={{ alignSelf: 'center' }}>Send your print link to customers or in a status.</span>
          </div>
        )}

        <hr className="divider" style={{ margin: '22px 0' }} />

        <h3 className="h3" style={{ marginBottom: 8 }}>How customers use it</h3>
        <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6, fontSize: 15, color: 'var(--ink-soft)' }}>
          <li>Customer scans the QR with the phone camera.</li>
          <li>The shop page opens in the browser. No app, no sign-up.</li>
          <li>They pick a job type, add files and choose copies, colour and sides.</li>
          <li>They submit and get a Print ID. The job appears in your Live jobs tab.</li>
        </ol>

        <div className="banner banner-yellow" style={{ marginTop: 20, marginBottom: 0 }}>
          <span className="grow">
            <b>Regenerate QR</b> makes a fresh link. Old printed posters stop working, so print the new poster after you regenerate.
          </span>
        </div>
      </section>
    </div>
  );
}
