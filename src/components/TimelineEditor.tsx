import React, { useMemo, useRef } from 'react';
import {
  FileText,
  Film,
  Layers,
  Music,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sticker,
  Trash2,
  Type,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SEC, formatSeconds, timerangeEnd } from '../engine/timeUtil';
import { DraftProject, DraftSegment, DraftTrack, TrackType } from '../engine/types';

interface TimelineEditorProps {
  project: DraftProject;
  currentTimeUs: number;
  durationUs: number;
  zoomPxPerSec: number;
  selectedTrackId: string | null;
  selectedSegmentId: string | null;
  onZoomChange: (pxPerSec: number) => void;
  onSeek: (us: number) => void;
  onSelectSegment: (trackId: string, segmentId: string | null) => void;
  onAddTrack: (type: TrackType) => void;
  onDeleteTrack: (trackId: string) => void;
  onToggleTrackMute: (trackId: string) => void;
  onAddSegmentToTrack: (trackId: string) => void;
  onOpenSrtModal: () => void;
  onUploadLocalMedia: (files: FileList) => void;
  onResetDemo: () => void;
}

const TRACK_META: Record<
  TrackType,
  { label: string; colorClass: string; activeBorderClass: string; Icon: React.FC<{ className?: string }> }
> = {
  video: {
    label: 'Video',
    colorClass: 'bg-[#1D3244] border-[#2C4E69] text-[#D7ECFC]',
    activeBorderClass: 'border-[#00C4CC] ring-1 ring-[#00C4CC]/60',
    Icon: Film,
  },
  audio: {
    label: 'Audio',
    colorClass: 'bg-[#1B372F] border-[#295448] text-[#CFEFE4]',
    activeBorderClass: 'border-[#00C4CC] ring-1 ring-[#00C4CC]/60',
    Icon: Music,
  },
  text: {
    label: 'Text',
    colorClass: 'bg-[#3A2B1D] border-[#5D442B] text-[#FBE5CC]',
    activeBorderClass: 'border-[#00C4CC] ring-1 ring-[#00C4CC]/60',
    Icon: Type,
  },
  effect: {
    label: 'Effect',
    colorClass: 'bg-[#2E2242] border-[#4B366B] text-[#E6DAFA]',
    activeBorderClass: 'border-[#00C4CC] ring-1 ring-[#00C4CC]/60',
    Icon: Sparkles,
  },
  filter: {
    label: 'Filter',
    colorClass: 'bg-[#212D40] border-[#374B6B] text-[#DAE7FA]',
    activeBorderClass: 'border-[#00C4CC] ring-1 ring-[#00C4CC]/60',
    Icon: SlidersHorizontal,
  },
  sticker: {
    label: 'Sticker',
    colorClass: 'bg-[#3C2232] border-[#61354F] text-[#F9D8EB]',
    activeBorderClass: 'border-[#00C4CC] ring-1 ring-[#00C4CC]/60',
    Icon: Sticker,
  },
};

export const TimelineEditor: React.FC<TimelineEditorProps> = ({
  project,
  currentTimeUs,
  durationUs,
  zoomPxPerSec,
  selectedSegmentId,
  onZoomChange,
  onSeek,
  onSelectSegment,
  onAddTrack,
  onDeleteTrack,
  onToggleTrackMute,
  onAddSegmentToTrack,
  onOpenSrtModal,
  onUploadLocalMedia,
  onResetDemo,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const rulerRef = useRef<HTMLDivElement>(null);

  const totalSec = Math.max(10, Math.ceil(durationUs / SEC) + 3);
  const timelineWidthPx = totalSec * zoomPxPerSec;

  const tickMarks = useMemo(() => {
    const marks: number[] = [];
    for (let s = 0; s <= totalSec; s++) {
      marks.push(s);
    }
    return marks;
  }, [totalSec]);

  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, e.clientX - rect.left);
    const sec = x / zoomPxPerSec;
    onSeek(Math.round(sec * SEC));
  };

  const renderSegmentSummary = (seg: DraftSegment): string => {
    if (seg.type === 'text') return seg.text.replace(/\n/g, ' ');
    if (seg.type === 'video' || seg.type === 'audio') return seg.material_name;
    if (seg.type === 'effect') return seg.effect_key;
    if (seg.type === 'filter') return `${seg.filter_key} (${seg.intensity}%)`;
    return `Sticker ${seg.resource_id.slice(0, 8)}`;
  };

  return (
    <div className="flex flex-col h-full bg-[#0C0F14] select-none">
      {/* Timeline Toolbar */}
      <div className="flex items-center justify-between gap-4 px-4 py-2 border-b border-[#1D222D] bg-[#11151D] overflow-x-auto">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-xs font-medium text-[#8D96A8] mr-1 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" />
            Add Track
          </span>
          {(['video', 'audio', 'text', 'effect', 'filter', 'sticker'] as TrackType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => onAddTrack(type)}
              className="px-2.5 py-1 text-xs font-medium rounded border border-[#242B39] bg-[#161B24] text-[#CBD3E3] hover:bg-[#1E2533] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              + {TRACK_META[type].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,audio/*,image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadLocalMedia(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1 text-xs font-medium rounded border border-[#242B39] bg-[#161B24] text-[#CBD3E3] hover:bg-[#1E2533] hover:text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Media</span>
          </button>
          <button
            type="button"
            onClick={onOpenSrtModal}
            className="px-2.5 py-1 text-xs font-medium rounded border border-[#242B39] bg-[#161B24] text-[#CBD3E3] hover:bg-[#1E2533] hover:text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Import SRT</span>
          </button>
          <button
            type="button"
            onClick={onResetDemo}
            className="px-2.5 py-1 text-xs font-medium rounded border border-[#242B39] bg-[#161B24] text-[#9AA4B8] hover:text-white hover:bg-[#1E2533] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            title="Reset to demo.py tutorial draft"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Demo</span>
          </button>

          <div className="flex items-center gap-2 pl-2 ml-1 border-l border-[#222834]">
            <span className="text-[11px] text-[#7D879B] font-mono">Zoom</span>
            <input
              type="range"
              min={45}
              max={200}
              value={zoomPxPerSec}
              onChange={(e) => onZoomChange(Number(e.target.value))}
              aria-label="Timeline zoom"
              className="w-20 accent-[#00C4CC] h-1 bg-[#252C3A] rounded-lg cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Tracks & Ruler Container */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Track Headers Column */}
        <div className="w-52 shrink-0 border-r border-[#1D222D] bg-[#10141B] flex flex-col">
          <div className="h-7 border-b border-[#1D222D] px-3 flex items-center justify-between text-[11px] text-[#6E778A] font-mono">
            <span>Tracks ({project.tracks.length})</span>
            <span>Layer</span>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-[#1A1F2A]">
            {project.tracks.map((track: DraftTrack) => {
              const Meta = TRACK_META[track.type];
              const Icon = Meta.Icon;
              return (
                <div
                  key={track.id}
                  className="h-14 px-3 flex items-center justify-between gap-2 hover:bg-[#141923] transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className="w-3.5 h-3.5 text-[#8D96A8] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#E2E7F0] truncate">
                        {track.name || Meta.label}
                      </div>
                      <div className="text-[11px] text-[#6E778A] font-mono">
                        {Meta.label} · z{track.relative_index}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAddSegmentToTrack(track.id)}
                      className="p-1 rounded text-[#8D96A8] hover:text-[#00C4CC] hover:bg-[#1C2230]"
                      title={`Add ${Meta.label} segment`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleTrackMute(track.id)}
                      className={`p-1 rounded hover:bg-[#1C2230] ${
                        track.mute ? 'text-[#E06C75]' : 'text-[#8D96A8] hover:text-white'
                      }`}
                      title={track.mute ? 'Unmute track' : 'Mute track'}
                    >
                      {track.mute ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTrack(track.id)}
                      className="p-1 rounded text-[#6E778A] hover:text-[#E06C75] hover:bg-[#1C2230]"
                      title="Delete track"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Scrollable Lanes */}
        <div className="flex-1 overflow-auto relative bg-[#0B0E13]">
          <div style={{ width: `${timelineWidthPx}px`, minWidth: '100%' }} className="relative min-h-full">
            {/* Time Ruler */}
            <div
              ref={rulerRef}
              onClick={handleRulerClick}
              className="h-7 border-b border-[#1D222D] bg-[#10141B] sticky top-0 z-20 cursor-pointer relative"
            >
              {tickMarks.map((sec) => (
                <div
                  key={sec}
                  className="absolute top-0 bottom-0 border-l border-[#222937] pl-1 text-[10px] font-mono tabular-nums text-[#6E778A] pt-1"
                  style={{ left: `${sec * zoomPxPerSec}px` }}
                >
                  {sec}s
                </div>
              ))}
            </div>

            {/* Playhead Line */}
            <div
              className="absolute top-0 bottom-0 w-px bg-[#00C4CC] z-30 pointer-events-none"
              style={{ left: `${(currentTimeUs / SEC) * zoomPxPerSec}px` }}
            >
              <div className="w-2.5 h-2.5 bg-[#00C4CC] -ml-[4.5px] rotate-45 -mt-1" />
            </div>

            {/* Track Lanes */}
            <div className="divide-y divide-[#171C26]">
              {project.tracks.map((track) => {
                const Meta = TRACK_META[track.type];
                return (
                  <div
                    key={track.id}
                    onClick={() => onSelectSegment(track.id, null)}
                    className={`h-14 relative ${track.mute ? 'opacity-45' : ''}`}
                  >
                    {track.segments.map((seg) => {
                      const leftPx = (seg.target_timerange.start / SEC) * zoomPxPerSec;
                      const widthPx = Math.max(26, (seg.target_timerange.duration / SEC) * zoomPxPerSec);
                      const isSelected = selectedSegmentId === seg.id;
                      const hasTransition = seg.type === 'video' && Boolean(seg.transition);
                      const hasFade =
                        (seg.type === 'audio' || seg.type === 'video') &&
                        seg.fade &&
                        (seg.fade.in_duration > 0 || seg.fade.out_duration > 0);

                      return (
                        <button
                          key={seg.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectSegment(track.id, seg.id);
                          }}
                          style={{ left: `${leftPx}px`, width: `${widthPx}px` }}
                          className={`absolute top-1.5 bottom-1.5 rounded border px-2 py-1 text-left overflow-hidden transition-colors cursor-pointer ${
                            Meta.colorClass
                          } ${isSelected ? Meta.activeBorderClass : 'hover:brightness-115'}`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[11px] font-medium leading-tight truncate">
                            <span className="truncate">{renderSegmentSummary(seg)}</span>
                          </div>
                          <div className="text-[10px] opacity-75 font-mono tabular-nums truncate mt-0.5">
                            {formatSeconds(seg.target_timerange.duration)}
                            {seg.keyframes.length > 0 ? ` · ${seg.keyframes.length} kf` : ''}
                            {hasTransition ? ' · tr' : ''}
                            {hasFade ? ' · fade' : ''}
                          </div>

                          {/* Keyframe Diamonds */}
                          {seg.keyframes.map((kf) => {
                            const ratio =
                              seg.target_timerange.duration > 0
                                ? Math.max(0, Math.min(1, kf.time_offset / seg.target_timerange.duration))
                                : 0;
                            return (
                              <span
                                key={kf.id}
                                className="absolute bottom-1 w-1.5 h-1.5 bg-[#00C4CC] rotate-45 pointer-events-none"
                                style={{ left: `calc(${ratio * 100}% - 3px)` }}
                              />
                            );
                          })}
                        </button>
                      );
                    })}

                    {/* End marker helper if track is empty */}
                    {track.segments.length === 0 && (
                      <div className="absolute inset-y-0 left-3 flex items-center text-[11px] text-[#4E5668] pointer-events-none">
                        Empty {Meta.label.toLowerCase()} track — click + to add segment
                      </div>
                    )}
                  </div>
                );
              })}

              {project.tracks.length === 0 && (
                <div className="p-8 text-center text-xs text-[#6E778A]">
                  No tracks yet. Add a Video, Audio, Text, Effect, Filter, or Sticker track from the toolbar above.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quiet Timeline Summary Footer */}
      <div className="px-4 py-1.5 border-t border-[#1D222D] bg-[#0F131A] flex items-center justify-between text-[11px] text-[#7D879B] font-mono tabular-nums">
        <div>
          Total Duration: {formatSeconds(durationUs)} ({durationUs.toLocaleString()} µs)
        </div>
        <div>
          Segments: {project.tracks.reduce((acc, t) => acc + t.segments.length, 0)} · End:{' '}
          {formatSeconds(
            project.tracks.reduce(
              (max, t) =>
                Math.max(
                  max,
                  ...t.segments.map((s) => timerangeEnd(s.target_timerange)),
                ),
              0,
            ),
          )}
        </div>
      </div>
    </div>
  );
};
