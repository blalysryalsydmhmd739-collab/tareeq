'use client';

import dynamic from 'next/dynamic';
import { Navbar } from '@/components/Navbar';

const TransitNetworkGraph = dynamic(
  () => import('@/components/transit-graph/TransitNetworkGraph').then((m) => m.TransitNetworkGraph),
  { ssr: false }
);

export default function TransitMapPage({
  searchParams,
}: {
  searchParams: { stop?: string };
}) {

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
          <TransitNetworkGraph initialStopName={searchParams.stop ?? null} />
        </div>
      </main>
    </div>
  );
}
