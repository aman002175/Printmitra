import type { Metadata } from 'next';
import { getAdminUser } from '@/lib/auth';
import AdminPanel from '@/components/AdminPanel';
import AuthForm from '@/components/AuthForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Print Mitra Admin',
  robots: { index: false, follow: false },
};

export default async function AdminAccessPage() {
  const admin = await getAdminUser();
  if (!admin) return <AuthForm initial="admin" />;
  return <AdminPanel adminName={admin.name} />;
}
