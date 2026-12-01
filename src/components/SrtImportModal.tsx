import React, { useState } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import { parseSrt, tim } from '../engine/timeUtil';

interface SrtImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (opts: {
    trackName: string;
    srtContent: string;
    timeOffsetUs: number;
    fontSize: number;
    colorHex: string;
    transformY: number;
  }) => void;
}

const SAMPLE_SRT = `1
00:00:00,710 --> 00:00:03,220
Lorem ipsum dolor sit amet
consectetur, adipisicing elit.

2
00:00:03,220 --> 00:00:05,970
Dignissimos et quod laboriosam
iure magni expedita

3
00:00:05,970 --> 00:00:09,130
nisi, quis quaerat. Rem, facere!`;

export const SrtImportModal: React.FC<SrtImportModalProps> = ({ isOpen, onClose, onImport }) => {
  const [trackName, setTrackName] = useState('subtitle');
  const [timeOffsetStr, setTimeOffsetStr] = useState('0s');
  const [fontSize, setFontSize] = useState(5.0);
  const [colorHex, setColorHex] = useState('#ffffff');
  const [transformY, setTransformY] = useState(-0.8);
  const [srtContent, setSrtContent] = useState(SAMPLE_SRT);

  if (!isOpen) return null;

  const previewEntries = parseSrt(srtContent, tim(timeOffsetStr));

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSrtContent(reader.result);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-xl bg-[#12161F] border border-[#242B39] rounded-lg shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#1E2430]">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#00C4CC]" />
            <h2 className="text-sm font-semibold text-[#EDF1F7]">Import SRT Subtitles</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-[#8D96A8] hover:text-white hover:bg-[#1E2533]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="block">
              <span className="text-xs text-[#8D96A8]">Track Name</span>
              <input
                type="text"
                value={trackName}
                onChange={(e) => setTrackName(e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 text-xs rounded bg-[#0C0F14] border border-[#252D3C] text-[#E6E9F0] focus:outline-none focus:border-[#00C4CC]"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#8D96A8]">Time Offset</span>
              <input
                type="text"
                value={timeOffsetStr}
                onChange={(e) => setTimeOffsetStr(e.target.value)}
                placeholder="e.g. 1.5s"
                className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono rounded bg-[#0C0F14] border border-[#252D3C] text-[#E6E9F0] focus:outline-none focus:border-[#00C4CC]"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#8D96A8]">Font Size</span>
              <input
                type="number"
                step="0.5"
                min="2"
                max="24"
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono rounded bg-[#0C0F14] border border-[#252D3C] text-[#E6E9F0] focus:outline-none focus:border-[#00C4CC]"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#8D96A8]">Y Position</span>
              <input
                type="number"
                step="0.1"
                min="-1"
                max="1"
                value={transformY}
                onChange={(e) => setTransformY(Number(e.target.value))}
                className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono rounded bg-[#0C0F14] border border-[#252D3C] text-[#E6E9F0] focus:outline-none focus:border-[#00C4CC]"
              />
            </label>
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs text-[#8D96A8]">
              <span>Text Color</span>
              <input
                type="color"
                value={colorHex}
                onChange={(e) => setColorHex(e.target.value)}
                className="w-6 h-6 rounded bg-transparent border border-[#252D3C] cursor-pointer"
              />
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSrtContent(SAMPLE_SRT)}
                className="px-2.5 py-1 text-xs rounded border border-[#252D3C] text-[#9AA4B8] hover:text-white hover:bg-[#1C2230]"
              >
                Load Tutorial SRT
              </button>
              <label className="px-2.5 py-1 text-xs rounded border border-[#252D3C] text-[#CBD3E3] hover:text-white hover:bg-[#1C2230] cursor-pointer flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload .srt</span>
                <input type="file" accept=".srt,text/plain" className="hidden" onChange={handleFileChange} />
              </label>
            </div>
          </div>

          <div>
            <textarea
              rows={8}
              value={srtContent}
              onChange={(e) => setSrtContent(e.target.value)}
              className="w-full p-3 text-xs font-mono rounded bg-[#0B0D12] border border-[#252D3C] text-[#D6DCE8] focus:outline-none focus:border-[#00C4CC]"
            />
            <div className="mt-1.5 text-xs text-[#7D879B] font-mono">
              Parsed {previewEntries.length} subtitle cue{previewEntries.length === 1 ? '' : 's'} with auto-wrapping enabled
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[#1E2430] bg-[#0E1118]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-medium rounded border border-[#252D3C] text-[#9AA4B8] hover:text-white hover:bg-[#1B212E]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={previewEntries.length === 0}
            onClick={() => {
              onImport({
                trackName: trackName.trim() || 'subtitle',
                srtContent,
                timeOffsetUs: tim(timeOffsetStr),
                fontSize,
                colorHex,
                transformY,
              });
              onClose();
            }}
            className="px-4 py-1.5 text-xs font-semibold rounded bg-[#00C4CC] text-[#061416] hover:bg-[#18D6DE] disabled:opacity-40 transition-colors"
          >
            Import {previewEntries.length} Subtitles
          </button>
        </div>
      </div>
    </div>
  );
};
