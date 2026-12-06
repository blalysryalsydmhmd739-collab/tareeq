'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { TareeqWheelchairLoader } from '@/components/ui/TareeqWheelchairLoader';
import { getSupabaseBrowserClient } from '@/lib/supabase';

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    const handleCallback = async () => {
      if (
        !process.env.NEXT_PUBLIC_SUPABASE_URL ||
        !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ) {
        router.replace('/');
        return;
      }

      const supabase = getSupabaseBrowserClient();
      const params = new URLSearchParams(window.location.search);
      const code = params.get('code');

      if (code) {
        await supabase.auth.exchangeCodeForSession(code);
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace('/');
        return;
      }

      const { data: profile } = await supabase
        .from('users')
        .select('onboarding_completed')
        .eq('id', user.id)
        .maybeSingle();

      router.replace(profile?.onboarding_completed ? '/' : '/onboarding');
    };

    void handleCallback();
  }, [router]);

  return (
    <main
      id="main-content"
      className="flex min-h-screen items-center justify-center p-6 text-center"
    >
      <div className="liquid-glass max-w-sm rounded-3xl p-6">
        <TareeqWheelchairLoader label="جاري إتمام تسجيل الدخول بحساب Google..." />
      </div>
    </main>
  );
}
