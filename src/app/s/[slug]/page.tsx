import { getDb, getGlobalSettings, getShopSettings, type Service, type Shop } from '@/lib/db';
import { isBlocked } from '@/lib/billing';
import CustomerPage, { type CustomerService } from '@/components/CustomerPage';

export const dynamic = 'force-dynamic';

function ClosedPage({ title, body, link }: { title: string; body: string; link?: { href: string; label: string } }) {
  return (
    <div className="cust-page">
      <header className="cust-top">
        <div className="wrap cust-top-in">
          <div className="l-logo">
            <span className="l-logo-mark">PM</span>
            Print Mitra
          </div>
        </div>
      </header>
      <main className="wrap" style={{ maxWidth: 560, padding: '60px 16px' }}>
        <div className="card card-pad shadow" style={{ textAlign: 'center', padding: 34 }}>
          <h1 className="h2" style={{ fontSize: 28, marginBottom: 10 }}>
            {title}
          </h1>
          <p style={{ color: 'var(--ink-soft)', marginBottom: 18 }}>{body}</p>
          {link ? (
            <a className="btn btn-ink" href={link.href}>
              {link.label}
            </a>
          ) : null}
        </div>
      </main>
    </div>
  );
}

export default async function ShopPublicPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ k?: string }>;
}) {
  const { slug } = await params;
  const { k } = await searchParams;
  const db = getDb();
  const shop = db.prepare('SELECT * FROM shops WHERE slug = ?').get(slug) as Shop | undefined;

  if (!shop) {
    return (
      <ClosedPage
        title="Shop not found"
        body="This shop page does not exist. Check the QR poster or ask the shop for the correct link."
      />
    );
  }

  if (k && k !== shop.qr_token) {
    return (
      <ClosedPage
        title="This QR is old"
        body="The shop printed a new QR poster. Scan the new poster, or ask the shop for the current link."
        link={{ href: `/s/${shop.slug}`, label: 'Open the current shop page' }}
      />
    );
  }

  if (isBlocked(shop)) {
    return (
      <ClosedPage
        title="This shop is closed for online jobs"
        body={`${shop.name} is not accepting online print jobs right now. Please ask at the counter.`}
      />
    );
  }

  const services = db
    .prepare("SELECT id, key, name, kind, unit, price_bw, price_color FROM services WHERE shop_id = ? AND active = 1 ORDER BY sort, id")
    .all(shop.id) as CustomerService[];
  const settings = getShopSettings(shop.id);
  const globals = getGlobalSettings();

  return (
    <CustomerPage
      shop={{
        name: shop.name,
        slug: shop.slug,
        phone: shop.phone || '',
        printer_status: shop.printer_status,
        printer_note: shop.printer_note,
        open_time: settings.open_time,
        close_time: settings.close_time,
      }}
      services={services}
      settings={{
        default_copies: settings.default_copies,
        default_color: settings.default_color,
        default_sides: settings.default_sides,
        cleanup_minutes: settings.cleanup_minutes,
        show_estimate: settings.show_estimate,
      }}
      globals={{
        feature_autocrop: globals.feature_autocrop === '1',
        feature_estimates: globals.feature_estimates === '1',
      }}
    />
  );
}
