'use client';

import { useEffect, useRef, useState } from 'react';
import { MapPin, Route, Search, X } from 'lucide-react';

export interface TransitSearchResult {
  id: string;
  type: 'stop' | 'line';
  label: string;
  detail: string;
  nodeId?: string;
  lineId?: string;
}

interface TransitSearchBoxProps {
  query: string;
  onQueryChange: (value: string) => void;
  results: TransitSearchResult[];
  onSelect: (result: TransitSearchResult) => void;
  isHighContrast: boolean;
}

export function TransitSearchBox({
  query,
  onQueryChange,
  results,
  onSelect,
  isHighContrast,
}: TransitSearchBoxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const blurTimer = useRef<number | null>(null);
  const showResults = isOpen && query.trim().length >= 2;
  const controlClass = isHighContrast
    ? 'border-yellow-300 bg-black text-yellow-300'
    : 'border-slate-900/15 bg-white/85 text-slate-900';

  useEffect(() => {
    if (query.trim().length < 2) setIsOpen(false);
  }, [query]);

  useEffect(() => {
    return () => {
      if (blurTimer.current) window.clearTimeout(blurTimer.current);
    };
  }, []);

  const closeWithDelay = () => {
    if (blurTimer.current) window.clearTimeout(blurTimer.current);
    blurTimer.current = window.setTimeout(() => setIsOpen(false), 150);
  };

  const handleSelect = (result: TransitSearchResult) => {
    setIsOpen(false);
    onSelect(result);
  };

  return (
    <div
      className="relative"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setIsOpen(false);
      }}
    >
      <Search
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-55"
        aria-hidden="true"
      />
      <input
        type="search"
        role="combobox"
        aria-label="ابحث عن موقف أو خط مواصلات"
        aria-expanded={showResults}
        aria-controls="transit-search-results"
        aria-autocomplete="list"
        value={query}
        onFocus={() => setIsOpen(true)}
        onClick={() => {
          if (query.trim().length >= 2) setIsOpen(true);
        }}
        onBlur={closeWithDelay}
        onChange={(event) => {
          setIsOpen(true);
          onQueryChange(event.target.value);
        }}
        placeholder="ابحث عن موقف أو خط (مثال: ترام 1)"
        className={`h-11 w-full rounded-full border py-1.5 pr-9 pl-10 text-xs font-bold outline-none transition-colors placeholder:font-semibold placeholder:opacity-55 focus:border-[#111111] ${controlClass}`}
      />
      {query && (
        <button
          type="button"
          onClick={() => {
            setIsOpen(false);
            onQueryChange('');
          }}
          aria-label="مسح البحث"
          className={`absolute left-0 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg ${
            isHighContrast ? 'hover:bg-yellow-300 hover:text-black' : 'hover:bg-slate-100'
          }`}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}

      {showResults && (
        <div
          id="transit-search-results"
          role="listbox"
          aria-label="نتائج البحث"
          className={`absolute inset-x-0 top-[calc(100%+0.4rem)] z-50 max-h-60 overflow-y-auto rounded-2xl border p-1.5 shadow-2xl ${
            isHighContrast ? 'border-yellow-300 bg-black' : 'liquid-glass'
          }`}
        >
          {results.length === 0 ? (
            <p className="px-3 py-3 text-xs font-bold opacity-70" role="status">
              لا توجد نتائج مطابقة
            </p>
          ) : (
            results.map((result) => (
              <button
                key={result.id}
                type="button"
                role="option"
                aria-selected="false"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => handleSelect(result)}
                className={`flex min-h-12 w-full items-center gap-2 rounded-lg px-3 py-2 text-right transition-colors ${
                  isHighContrast
                    ? 'hover:bg-yellow-300 hover:text-black'
                    : 'hover:bg-slate-100'
                }`}
              >
                {result.type === 'stop' ? (
                  <MapPin className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Route className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-extrabold">{result.label}</span>
                  <span className="block truncate text-[10px] font-semibold opacity-65">
                    {result.detail}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
