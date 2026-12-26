import AuthForm from '@/components/AuthForm';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string; google?: string }> }) {
  const sp = await searchParams;
  const initial = sp.mode === 'signup' ? 'signup' : 'login';
  let googleNotice = '';
  if (sp.google === 'unconfigured') {
    googleNotice = 'Google login is not set up yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to switch it on.';
  } else if (sp.google === 'error') {
    googleNotice = 'Google login did not finish. Please try again.';
  }
  return <AuthForm initial={initial} googleNotice={googleNotice} />;
}
