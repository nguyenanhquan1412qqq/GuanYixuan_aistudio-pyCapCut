import React, { useMemo, useState } from 'react';
import { Check, Copy, Search } from 'lucide-react';
import { METADATA, METADATA_CATEGORIES, TOTAL_METADATA_COUNT } from '../engine/metadata';
import { SEC } from '../engine/timeUtil';
import { DraftSegment, MetadataCatalog } from '../engine/types';

interface MetadataBrowserViewProps {
  selectedSegment: DraftSegment | null;
  onApplyMetadata: (category: keyof MetadataCatalog, key: string) => void;
}

export const MetadataBrowserView: React.FC<MetadataBrowserViewProps> = ({
  selectedSegment,
  onApplyMetadata,
}) => {
  const [activeCategory, setActiveCategory] = useState<keyof MetadataCatalog>('transitions');
  const [query, setQuery] = useState('');
  const [vipFilter, setVipFilter] = useState<'all' | 'free' | 'vip'>('all');
  const [page, setPage] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const pageSize = 50;
  const catMeta = METADATA_CATEGORIES.find((c) => c.id === activeCategory)!;

  const filteredItems = useMemo(() => {
    const raw = METADATA[activeCategory] as any[];
    const q = query.trim().toLowerCase();
    return raw.filter((item) => {
      if (vipFilter === 'free' && item.is_vip) return false;
      if (vipFilter === 'vip' && !item.is_vip) return false;
      if (!q) return true;
      return (
        String(item.name).toLowerCase().includes(q) ||
        String(item.key).toLowerCase().includes(q) ||
        String(item.resource_id).includes(q) ||
        String(item.effect_id).includes(q)
      );
    });
  }, [activeCategory, query, vipFilter]);

  const pageItems = filteredItems.slice(page * pageSize, (page + 1) * pageSize);
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));

  const canApply = (cat: keyof MetadataCatalog): boolean => {
    if (!selectedSegment) return false;
    if (selectedSegment.type === 'video') {
      return [
        'masks',
        'mix_modes',
        'transitions',
        'filters',
        'video_intros',
        'video_outros',
        'video_groups',
        'video_scene_effects',
        'video_character_effects',
      ].includes(cat);
    }
    if (selectedSegment.type === 'text') {
      return ['fonts', 'text_intros', 'text_outros', 'text_loops'].includes(cat);
    }
    if (selectedSegment.type === 'audio') {
      return ['audio_scene_effects', 'tone_effects'].includes(cat);
    }
    if (selectedSegment.type === 'filter') return cat === 'filters';
    if (selectedSegment.type === 'effect') {
      return cat === 'video_scene_effects' || cat === 'video_character_effects';
    }
    return false;
  };

  const copyCode = (itemKey: string) => {
    const snippet = `cc.${catMeta.enumName}.${itemKey}`;
    navigator.clipboard?.writeText(snippet).catch(() => {});
    setCopiedKey(itemKey);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  return (
    <div className="h-full flex bg-[#0B0D11] overflow-hidden">
      {/* Left Category Sidebar */}
      <aside className="w-60 shrink-0 border-r border-[#1E2430] bg-[#10141C] flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1E2430]">
          <div className="text-xs font-semibold text-[#EDF1F7]">CapCut Metadata Catalog</div>
          <div className="text-[11px] text-[#7D879B] font-mono tabular-nums mt-0.5">
            {TOTAL_METADATA_COUNT.toLocaleString()} indexed resources
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {METADATA_CATEGORIES.map((cat) => {
            const count = (METADATA[cat.id] as any[]).length;
            const active = cat.id === activeCategory;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveCategory(cat.id);
                  setPage(0);
                }}
                className={`w-full px-3 py-2 rounded text-left text-xs flex items-center justify-between transition-colors ${
                  active
                    ? 'bg-[#17232E] text-[#00C4CC] font-medium'
                    : 'text-[#A8B2C5] hover:bg-[#151B26] hover:text-white'
                }`}
              >
                <span className="truncate">{cat.label}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-70">{count}</span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Table Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Search & Filter Header */}
        <div className="px-5 py-3 border-b border-[#1E2430] bg-[#0E1118] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-semibold text-[#EDF1F7]">
              {catMeta.label}{' '}
              <span className="font-mono font-normal text-xs text-[#7D879B]">({catMeta.enumName})</span>
            </h1>
            <div className="text-[11px] text-[#7D879B] mt-0.5">
              Showing {filteredItems.length.toLocaleString()} entries
              {selectedSegment ? ` · Selected segment: ${selectedSegment.label}` : ''}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6E778A] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
                placeholder="Search name or resource ID..."
                className="pl-8 pr-3 py-1.5 w-60 text-xs rounded bg-[#0B0D12] border border-[#242B39] text-[#E6E9F0] focus:outline-none focus:border-[#00C4CC]"
              />
            </div>

            <div className="flex items-center bg-[#141923] rounded border border-[#242B39] p-0.5 text-xs">
              {(['all', 'free', 'vip'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => {
                    setVipFilter(tier);
                    setPage(0);
                  }}
                  className={`px-2.5 py-1 rounded capitalize transition-colors ${
                    vipFilter === tier
                      ? 'bg-[#222B3B] text-white font-medium'
                      : 'text-[#8D96A8] hover:text-white'
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-[#10141C] border-b border-[#1E2430] z-10">
              <tr className="text-[11px] text-[#7D879B]">
                <th className="py-2.5 px-4 font-medium">Name / Enum Key</th>
                <th className="py-2.5 px-4 font-medium">Resource ID</th>
                <th className="py-2.5 px-4 font-medium">Effect ID</th>
                <th className="py-2.5 px-4 font-medium">Details</th>
                <th className="py-2.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#171C26]">
              {pageItems.map((item: any) => (
                <tr key={`${item.key}-${item.resource_id}`} className="hover:bg-[#131822]">
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-[#E6E9F0]">{item.name}</div>
                    <div className="text-[11px] text-[#6E778A] font-mono">
                      {catMeta.enumName}.{item.key}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-[#9AA4B8]">
                    {item.resource_id || '—'}
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-[#9AA4B8]">
                    {item.effect_id || '—'}
                  </td>
                  <td className="py-2.5 px-4 text-[#8D96A8] font-mono text-[11px]">
                    {item.is_vip ? 'VIP' : 'Free'}
                    {item.duration !== undefined ? ` · ${(item.duration / SEC).toFixed(2)}s` : ''}
                    {item.default_duration !== undefined
                      ? ` · ${(item.default_duration / SEC).toFixed(2)}s`
                      : ''}
                    {Array.isArray(item.params) && item.params.length > 0
                      ? ` · ${item.params.length} params`
                      : ''}
                    {item.resource_type ? ` · ${item.resource_type}` : ''}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyCode(item.key)}
                        className="px-2 py-1 rounded border border-[#242B39] bg-[#141923] text-[#AAB3C4] hover:text-white inline-flex items-center gap-1"
                        title="Copy Python enum reference"
                      >
                        {copiedKey === item.key ? (
                          <Check className="w-3 h-3 text-[#00C4CC]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>Copy</span>
                      </button>
                      {canApply(activeCategory) && (
                        <button
                          type="button"
                          onClick={() => onApplyMetadata(activeCategory, item.key)}
                          className="px-2.5 py-1 rounded bg-[#00C4CC] text-[#061416] font-semibold hover:bg-[#18D6DE]"
                        >
                          Apply
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {pageItems.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#6E778A]">
                    No matching CapCut metadata resources found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-5 py-2.5 border-t border-[#1E2430] bg-[#0E1118] flex items-center justify-between text-xs text-[#8D96A8]">
          <span className="font-mono tabular-nums">
            Page {page + 1} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="px-3 py-1 rounded border border-[#242B39] bg-[#141923] hover:text-white disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="px-3 py-1 rounded border border-[#242B39] bg-[#141923] hover:text-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
