import { MapExplorer } from '@/components/MapExplorer';
import { Navbar } from '@/components/Navbar';

export default function HomePage() {
  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-x-hidden lg:h-[100dvh] lg:overflow-hidden">
      <Navbar floating />
      <main
        id="main-content"
        tabIndex={-1}
        className="flex min-h-0 flex-1 flex-col focus:outline-none"
      >
        <MapExplorer />
      </main>
    </div>
  );
}
