import { redirect } from 'next/navigation';
import { getShopUser } from '@/lib/auth';
import ShopDashboard from '@/components/ShopDashboard';

export const dynamic = 'force-dynamic';

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ setup?: string }> }) {
  const ctx = await getShopUser();
  if (!ctx) redirect('/login');
  const sp = await searchParams;
  return <ShopDashboard setup={sp.setup === '1'} />;
}
