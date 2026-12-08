'use client';

import { Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { TareeqWheelchairLoader } from '@/components/ui/TareeqWheelchairLoader';

const TransitNetworkGraph = dynamic(
  () => import('@/components/transit-graph/TransitNetworkGraph').then((m) => m.TransitNetworkGraph),
  { ssr: false }
);

function TransitMapContent() {
  const searchParams = useSearchParams();
  const stopParam = searchParams.get('stop');
  return <TransitNetworkGraph initialStopName={stopParam} />;
}

export default function TransitMapPage() {
  return (
    <div dir="rtl" className="flex h-[100dvh] flex-col overflow-hidden bg-transparent">
      <Navbar />
      <main
        id="main-content"
        tabIndex={-1}
        aria-label="شبكة المواصلات التفاعلية"
        className="flex h-[calc(100dvh-4rem)] min-h-0 flex-1 flex-col focus:outline-none"
      >
        <div className="min-h-0 flex-1">
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center">
                <TareeqWheelchairLoader label="جاري تحميل شبكة المواصلات..." />
              </div>
            }
          >
            <TransitMapContent />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
