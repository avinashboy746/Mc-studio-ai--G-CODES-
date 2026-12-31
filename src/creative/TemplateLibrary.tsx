import React, { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { CREATIVE_TEMPLATES, TEMPLATE_CATEGORIES } from './templates';
import { CreativeTemplate } from './types';

interface TemplateLibraryProps {
  initialFilter?: 'All' | 'Gaming Overlays';
  onUseTemplate: (template: CreativeTemplate) => void;
}

export const TemplateLibrary: React.FC<TemplateLibraryProps> = ({
  initialFilter = 'All',
  onUseTemplate,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>(initialFilter);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CREATIVE_TEMPLATES.filter((t) => {
      const catMatch =
        category === 'All' ||
        t.category === category ||
        (initialFilter === 'Gaming Overlays' && category === 'Gaming Overlays' && t.category.includes('Overlay'));
      const textMatch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        (t.tag || '').toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [query, category, initialFilter]);

  return (
    <div className="studio-scroll h-full overflow-y-auto bg-[#050507] text-white">
      <div className="mx-auto max-w-6xl px-5 py-7 sm:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 md:flex-row md:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              {initialFilter === 'Gaming Overlays' ? 'Overlay Library' : 'Templates Library'}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Preview, customize layers, and launch directly inside Graphic, Discord, or Animation Studio.
            </p>
          </div>
          <label className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search templates, overlays..."
              className="h-9 w-full rounded-lg border border-white/15 bg-[#0f1014] pl-9 pr-3 text-xs text-white placeholder-zinc-500 focus:border-white/40 focus:outline-none"
            />
          </label>
        </div>

        {/* Category Tabs */}
        <div className="studio-scroll mt-5 flex gap-1.5 overflow-x-auto pb-2">
          {TEMPLATE_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-white bg-white text-black'
                    : 'border-white/10 bg-[#0d0e12] text-zinc-400 hover:border-white/25 hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Grid */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((tpl) => (
            <div
              key={tpl.id}
              className="group flex flex-col justify-between overflow-hidden rounded-xl border border-white/10 bg-[#0d0e12] transition-colors hover:border-white/30"
            >
              {/* Crisp Procedural Preview Card */}
              <div
                className="relative flex aspect-video items-center justify-center overflow-hidden p-5"
                style={{
                  background: `linear-gradient(135deg, ${tpl.bgHex} 0%, #1d1e27 100%)`,
                }}
              >
                <div
                  className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-15"
                  style={{ backgroundColor: tpl.accentA }}
                />
                <div className="relative z-10 text-center">
                  <p className="font-display text-lg font-extrabold tracking-tight text-white">
                    {tpl.name}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-zinc-400">
                    {tpl.width} × {tpl.height} · {tpl.target === 'animation' ? 'Motion' : 'Editable Layers'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-white/10 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{tpl.category}</p>
                  <p className="text-[11px] text-zinc-500">{tpl.tag || tpl.target}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onUseTemplate(tpl)}
                  className="flex h-8 shrink-0 items-center gap-1 rounded-lg bg-white px-3 text-xs font-semibold text-black transition-colors hover:bg-zinc-200 whitespace-nowrap"
                >
                  Use
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="mt-8 rounded-xl border border-dashed border-white/15 bg-[#0b0c10] p-8 text-center text-xs text-zinc-400">
            No templates matched "{query}". Try another keyword or switch back to All.
          </div>
        )}
      </div>
    </div>
  );
};
