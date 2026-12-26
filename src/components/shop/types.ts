import type { PublicJob } from '@/lib/jobs';

export type { PublicJob };

export type ShopInfo = {
  id: number;
  slug: string;
  name: string;
  owner_name: string;
  phone: string;
  email: string;
  plan_status: 'trial' | 'active' | 'blocked';
  plan_start: string;
  plan_end: string;
  grace_until: string | null;
  qr_token: string;
  printer_status: 'ok' | 'busy' | 'off';
  printer_note: string | null;
  created_at: string;
};

export type ServiceRow = {
  id: number;
  shop_id: number;
  key: string;
  name: string;
  kind: string;
  unit: 'page' | 'sheet' | 'job';
  price_bw: number;
  price_color: number;
  active: number;
  sort: number;
};

export type PaymentRow = {
  id: number;
  shop_id: number;
  sub_id: number | null;
  amount: number;
  method: string;
  upi_txn_id: string | null;
  note: string | null;
  status: 'pending' | 'verified' | 'declined';
  created_at: string;
  verified_at: string | null;
};

export type SubscriptionRow = {
  id: number;
  shop_id: number;
  plan: string;
  amount: number;
  status: string;
  period_start: string;
  period_end: string;
  paid_at: string | null;
  created_at: string;
};

export type ShopMessage = {
  id: number;
  body: string;
  created_at: string;
  read: number;
};

export type Globals = {
  subscription_price: number;
  admin_upi_id: string;
  admin_upi_name: string;
  feature_autocrop: boolean;
  feature_reports: boolean;
  feature_estimates: boolean;
  grace_days: number;
  block_days: number;
};

export type ShopState = {
  shop: ShopInfo;
  status: 'active' | 'trial' | 'grace' | 'overdue' | 'blocked';
  daysLeft: number;
  settings: Record<string, string>;
  services: ServiceRow[];
  jobs: PublicJob[];
  doneJobs: PublicJob[];
  subscription: SubscriptionRow | null;
  payments: PaymentRow[];
  messages: ShopMessage[];
  globals: Globals;
  now: string;
};

export async function api(url: string, opts?: { method?: string; body?: unknown }): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    method: opts?.method || 'GET',
    headers: opts?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined') {
      window.location.href = '/login';
    }
    throw new Error(typeof data.error === 'string' ? data.error : 'Something went wrong. Try again.');
  }
  return data;
}

export function statusTagClass(status: string): string {
  switch (status) {
    case 'active':
      return 'tag tag-green';
    case 'trial':
      return 'tag tag-yellow';
    case 'grace':
      return 'tag tag-yellow';
    case 'overdue':
      return 'tag tag-red';
    default:
      return 'tag tag-red';
  }
}

export function statusText(status: string): string {
  switch (status) {
    case 'active':
      return 'Active';
    case 'trial':
      return 'Trial';
    case 'grace':
      return 'Grace period';
    case 'overdue':
      return 'Overdue';
    default:
      return 'Blocked';
  }
}
