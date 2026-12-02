import type { Metadata } from 'next';
import { Navbar } from '@/components/Navbar';
import { TransitNetworkGraph } from '@/components/transit-graph/TransitNetworkGraph';

export const metadata: Metadata = {
  title: 'شبكة المواصلات — طريق',
  description:
    'رسم تفاعلي لشبكة ترام وأتوبيس وميني باص ومشروع الإسكندرية مع المسارات والأجرة وإمكانية الوصول.',
};

export default async function TransitMapPage({
  searchParams,
}: {
  searchParams: Promise<{ stop?: string }>;
}) {
  const params = await searchParams;

  return (
    <div dir="rtl" className="flex h-[100dvh] flex-col overflow-hidden bg-slate-50">
      <Navbar />
      <main
        id="main-content"
        tabIndex={-1}
        aria-label="شبكة المواصلات التفاعلية"
        className="flex h-[calc(100dvh-4rem)] min-h-0 flex-1 flex-col focus:outline-none"
      >
        <div className="min-h-0 flex-1">
          <TransitNetworkGraph initialStopName={params.stop ?? null} />
        </div>
      </main>
    </div>
  );
}
