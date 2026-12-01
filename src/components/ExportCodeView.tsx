import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FolderArchive } from 'lucide-react';
import {
  downloadDraftZip,
  downloadJsonFile,
  exportDraftContent,
  exportDraftMetaInfo,
  generatePythonScript,
} from '../engine/draftExporter';
import { DraftProject } from '../engine/types';

interface ExportCodeViewProps {
  project: DraftProject;
}

export const ExportCodeView: React.FC<ExportCodeViewProps> = ({ project }) => {
  const [activeFile, setActiveFile] = useState<'draft_content' | 'draft_meta_info' | 'python'>(
    'draft_content',
  );
  const [copied, setCopied] = useState(false);

  const draftContentObj = useMemo(() => exportDraftContent(project), [project]);
  const draftMetaObj = useMemo(() => exportDraftMetaInfo(project), [project]);
  const pythonScript = useMemo(() => generatePythonScript(project), [project]);

  const activeText = useMemo(() => {
    if (activeFile === 'draft_content') return JSON.stringify(draftContentObj, null, 2);
    if (activeFile === 'draft_meta_info') return JSON.stringify(draftMetaObj, null, 2);
    return pythonScript;
  }, [activeFile, draftContentObj, draftMetaObj, pythonScript]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(activeText).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownloadCurrent = () => {
    if (activeFile === 'draft_content') {
      downloadJsonFile('draft_content.json', draftContentObj);
    } else if (activeFile === 'draft_meta_info') {
      downloadJsonFile('draft_meta_info.json', draftMetaObj);
    } else {
      const blob = new Blob([pythonScript], { type: 'text/x-python;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.name || 'demo'}.py`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="h-full flex flex-col bg-[#0B0D11] overflow-hidden">
      {/* Header Toolbar */}
      <div className="px-6 py-3.5 border-b border-[#1E2430] bg-[#10141C] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-0.5 bg-[#0B0E14] rounded border border-[#242B39]">
          {(
            [
              { id: 'draft_content', label: 'draft_content.json' },
              { id: 'draft_meta_info', label: 'draft_meta_info.json' },
              { id: 'python', label: 'pyCapCut Script (.py)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFile(tab.id)}
              className={`px-3 py-1.5 text-xs font-mono rounded transition-colors whitespace-nowrap shrink-0 ${
                activeFile === tab.id
                  ? 'bg-[#1B2433] text-[#00C4CC] font-medium'
                  : 'text-[#8D96A8] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="px-3 py-1.5 text-xs font-medium rounded border border-[#252D3C] bg-[#141923] text-[#CBD3E3] hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#00C4CC]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCurrent}
            className="px-3 py-1.5 text-xs font-medium rounded border border-[#252D3C] bg-[#141923] text-[#CBD3E3] hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download File</span>
          </button>
          <button
            type="button"
            onClick={() => downloadDraftZip(project)}
            className="px-3.5 py-1.5 text-xs font-semibold rounded bg-[#00C4CC] text-[#061416] hover:bg-[#18D6DE] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <FolderArchive className="w-3.5 h-3.5" />
            <span>Download Draft ZIP</span>
          </button>
        </div>
      </div>

      {/* Code Viewport */}
      <div className="flex-1 overflow-auto p-6">
        <pre className="max-w-5xl mx-auto p-5 rounded-lg bg-[#0F131B] border border-[#1E2430] text-xs font-mono leading-relaxed text-[#D2DAE8] overflow-x-auto">
          {activeText}
        </pre>
      </div>
    </div>
  );
};
