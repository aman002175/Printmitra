import { NextResponse } from 'next/server';
import QRCode from 'qrcode';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const text = url.searchParams.get('text') || '';
  if (!text || text.length > 800) return NextResponse.json({ error: 'Invalid QR text.' }, { status: 400 });
  try {
    const dataUrl = await QRCode.toDataURL(text, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 720,
      color: { dark: '#111111', light: '#ffffff' },
    });
    return NextResponse.json({ dataUrl });
  } catch {
    return NextResponse.json({ error: 'Could not create QR.' }, { status: 500 });
  }
}
