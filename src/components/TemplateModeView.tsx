import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileJson, RefreshCw, Upload } from 'lucide-react';
import { downloadJsonFile, exportDraftContent } from '../engine/draftExporter';
import {
  inspectTemplateDraft,
  replaceTemplateMaterialByName,
  replaceTemplateText,
} from '../engine/templateEngine';
import { formatSeconds } from '../engine/timeUtil';
import { DraftProject } from '../engine/types';

interface TemplateModeViewProps {
  project: DraftProject;
}

export const TemplateModeView: React.FC<TemplateModeViewProps> = ({ project }) => {
  const [templateJson, setTemplateJson] = useState<Record<string, any>>(() =>
    exportDraftContent(project),
  );
  const [sourceLabel, setSourceLabel] = useState<string>(`${project.name} (from current timeline)`);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recalcStyle, setRecalcStyle] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const report = useMemo(() => inspectTemplateDraft(templateJson), [templateJson]);

  const handleLoadFromTimeline = () => {
    setTemplateJson(exportDraftContent(project));
    setSourceLabel(`${project.name} (from current timeline)`);
    setErrorMsg(null);
  };

  const handleUploadTemplate = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== 'object' || !parsed.materials) {
          throw new Error('JSON does not look like a plaintext CapCut draft_content.json.');
        }
        setTemplateJson(parsed);
        setSourceLabel(file.name);
        setErrorMsg(null);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to parse draft_content.json (encrypted drafts are unsupported).');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const copyValue = (val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedId(val);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="h-full overflow-y-auto bg-[#0B0D11] p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#1E2430]">
          <div>
            <h1 className="text-lg font-semibold text-[#EDF1F7]">Template Mode</h1>
            <p className="text-xs text-[#8D96A8] mt-1">
              Load a plaintext CapCut <code className="font-mono text-[#CBD3E3]">draft_content.json</code> to
              extract resource metadata (<code className="font-mono">inspect_material</code>), replace text
              segments (<code className="font-mono">replace_text</code>), or swap local media paths.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLoadFromTimeline}
              className="px-3 py-1.5 text-xs font-medium rounded border border-[#252D3C] bg-[#141923] text-[#CBD3E3] hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync From Timeline</span>
            </button>
            <label className="px-3 py-1.5 text-xs font-medium rounded border border-[#252D3C] bg-[#141923] text-[#CBD3E3] hover:text-white cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>Load draft_content.json</span>
              <input type="file" accept=".json,application/json" className="hidden" onChange={handleUploadTemplate} />
            </label>
            <button
              type="button"
              onClick={() => downloadJsonFile('draft_content.json', templateJson)}
              className="px-3.5 py-1.5 text-xs font-semibold rounded bg-[#00C4CC] text-[#061416] hover:bg-[#18D6DE] flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Modified JSON</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="px-4 py-3 rounded border border-[#5A242B] bg-[#241316] text-xs text-[#F2A6AE]">
            {errorMsg}
          </div>
        )}

        {/* Template Summary Strip */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#8D96A8] font-mono tabular-nums">
          <div className="flex items-center gap-1.5 text-[#E6E9F0]">
            <FileJson className="w-3.5 h-3.5 text-[#00C4CC]" />
            <span>{sourceLabel}</span>
          </div>
          <span>
            Canvas: {report.canvas.width}×{report.canvas.height} · {report.canvas.fps} fps
          </span>
          <span>Duration: {formatSeconds(report.canvas.duration)}</span>
          <span>Tracks: {report.tracks.length}</span>
          <span>
            Materials: {report.videos.length} video · {report.audios.length} audio · {report.texts.length} text
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Replace Text Content */}
          <section className="bg-[#10141C] border border-[#1E2430] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[#1E2430] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#E6E9F0]">Replace Text Segments</h2>
                <p className="text-[11px] text-[#7D879B]">Preserves formatting, fonts, bubbles & styles</p>
              </div>
              <label className="flex items-center gap-1.5 text-xs text-[#9AA4B8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={recalcStyle}
                  onChange={(e) => setRecalcStyle(e.target.checked)}
                  className="accent-[#00C4CC]"
                />
                <span>Recalculate style range</span>
              </label>
            </div>
            <div className="p-4 space-y-3">
              {report.texts.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#6E778A]">
                  No text materials found in this template draft.
                </div>
              ) : (
                report.texts.map((t, idx) => (
                  <div key={t.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-[#7D879B] font-mono">
                      <span>
                        Text #{idx} · {t.type}
                      </span>
                      <span>{t.id.slice(0, 12)}</span>
                    </div>
                    <textarea
                      rows={2}
                      value={t.text}
                      onChange={(e) =>
                        setTemplateJson((prev) =>
                          replaceTemplateText(prev, t.id, e.target.value, recalcStyle),
                        )
                      }
                      className="w-full p-2.5 text-xs rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0] focus:outline-none focus:border-[#00C4CC]"
                    />
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Right: Inspect Material Resource Metadata */}
          <section className="bg-[#10141C] border border-[#1E2430] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[#1E2430]">
              <h2 className="text-sm font-semibold text-[#E6E9F0]">Extracted Resource Metadata</h2>
              <p className="text-[11px] text-[#7D879B]">
                Output of <code className="font-mono">script.inspect_material()</code> for stickers, bubbles &amp; fancy text
              </p>
            </div>
            <div className="p-4 space-y-4 text-xs">
              <div>
                <div className="text-[11px] font-semibold text-[#9AA4B8] mb-1.5">
                  Stickers ({report.stickers.length})
                </div>
                {report.stickers.length === 0 ? (
                  <div className="text-[#6E778A]">None in template</div>
                ) : (
                  <div className="space-y-1.5">
                    {report.stickers.map((s, i) => (
                      <div
                        key={`${s.resource_id}-${i}`}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#0B0E14] border border-[#1E2430] font-mono text-[11px]"
                      >
                        <span className="truncate">
                          {s.resource_id} {s.name ? `· ${s.name}` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyValue(s.resource_id)}
                          className="text-[#8D96A8] hover:text-[#00C4CC] ml-2"
                        >
                          {copiedId === s.resource_id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[#1D2330]">
                <div className="text-[11px] font-semibold text-[#9AA4B8] mb-1.5">
                  Text Bubbles ({report.textBubbles.length})
                </div>
                {report.textBubbles.length === 0 ? (
                  <div className="text-[#6E778A]">None in template</div>
                ) : (
                  <div className="space-y-1.5">
                    {report.textBubbles.map((b, i) => (
                      <div
                        key={`${b.effect_id}-${i}`}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#0B0E14] border border-[#1E2430] font-mono text-[11px]"
                      >
                        <span className="truncate">
                          effect_id: {b.effect_id} · resource_id: {b.resource_id}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyValue(b.effect_id)}
                          className="text-[#8D96A8] hover:text-[#00C4CC] ml-2"
                        >
                          {copiedId === b.effect_id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[#1D2330]">
                <div className="text-[11px] font-semibold text-[#9AA4B8] mb-1.5">
                  Fancy Text Effects ({report.textEffects.length})
                </div>
                {report.textEffects.length === 0 ? (
                  <div className="text-[#6E778A]">None in template</div>
                ) : (
                  <div className="space-y-1.5">
                    {report.textEffects.map((ef, i) => (
                      <div
                        key={`${ef.resource_id}-${i}`}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#0B0E14] border border-[#1E2430] font-mono text-[11px]"
                      >
                        <span className="truncate">
                          resource_id: {ef.resource_id} {ef.name ? `· ${ef.name}` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyValue(ef.resource_id)}
                          className="text-[#8D96A8] hover:text-[#00C4CC] ml-2"
                        >
                          {copiedId === ef.resource_id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Replace Media By Name Table */}
        <section className="bg-[#10141C] border border-[#1E2430] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1E2430]">
            <h2 className="text-sm font-semibold text-[#E6E9F0]">Replace Media Materials</h2>
            <p className="text-[11px] text-[#7D879B]">
              Edit material names and local file paths in place (<code className="font-mono">replace_material_by_name</code>)
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#1E2430] text-[11px] text-[#7D879B]">
                  <th className="py-2.5 px-4 font-medium">Type</th>
                  <th className="py-2.5 px-4 font-medium">Material Name</th>
                  <th className="py-2.5 px-4 font-medium">Local File Path</th>
                  <th className="py-2.5 px-4 font-medium text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A1F2B]">
                {report.videos.map((v) => (
                  <tr key={v.id} className="hover:bg-[#141924]">
                    <td className="py-2 px-4 font-mono text-[#8D96A8]">{v.type}</td>
                    <td className="py-2 px-4">
                      <input
                        type="text"
                        value={v.material_name}
                        onChange={(e) =>
                          setTemplateJson((prev) =>
                            replaceTemplateMaterialByName(prev, 'video', v.id, e.target.value, v.path),
                          )
                        }
                        className="w-full px-2 py-1 rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0]"
                      />
                    </td>
                    <td className="py-2 px-4">
                      <input
                        type="text"
                        value={v.path}
                        onChange={(e) =>
                          setTemplateJson((prev) =>
                            replaceTemplateMaterialByName(
                              prev,
                              'video',
                              v.id,
                              v.material_name,
                              e.target.value,
                            ),
                          )
                        }
                        className="w-full px-2 py-1 font-mono rounded bg-[#0B0E14] border border-[#242B39] text-[#CBD3E3]"
                      />
                    </td>
                    <td className="py-2 px-4 font-mono tabular-nums text-right text-[#8D96A8]">
                      {formatSeconds(v.duration)}
                    </td>
                  </tr>
                ))}
                {report.audios.map((a) => (
                  <tr key={a.id} className="hover:bg-[#141924]">
                    <td className="py-2 px-4 font-mono text-[#8D96A8]">audio</td>
                    <td className="py-2 px-4">
                      <input
                        type="text"
                        value={a.name}
                        onChange={(e) =>
                          setTemplateJson((prev) =>
                            replaceTemplateMaterialByName(prev, 'audio', a.id, e.target.value, a.path),
                          )
                        }
                        className="w-full px-2 py-1 rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0]"
                      />
                    </td>
                    <td className="py-2 px-4">
                      <input
                        type="text"
                        value={a.path}
                        onChange={(e) =>
                          setTemplateJson((prev) =>
                            replaceTemplateMaterialByName(prev, 'audio', a.id, a.name, e.target.value),
                          )
                        }
                        className="w-full px-2 py-1 font-mono rounded bg-[#0B0E14] border border-[#242B39] text-[#CBD3E3]"
                      />
                    </td>
                    <td className="py-2 px-4 font-mono tabular-nums text-right text-[#8D96A8]">
                      {formatSeconds(a.duration)}
                    </td>
                  </tr>
                ))}
                {report.videos.length === 0 && report.audios.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[#6E778A]">
                      No video or audio materials in this template.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
