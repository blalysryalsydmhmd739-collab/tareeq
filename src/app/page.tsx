import { MapExplorer } from '@/components/MapExplorer';
import { Navbar } from '@/components/Navbar';

export default function HomePage() {
  return (
    <div className="flex min-h-[100dvh] flex-col overflow-x-hidden">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col focus:outline-none">
        <MapExplorer />
      </main>
    </div>
  );
}
