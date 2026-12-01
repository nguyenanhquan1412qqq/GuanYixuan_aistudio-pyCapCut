import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { METADATA } from '../engine/metadata';
import { SEC, hexToRgbTuple, rgbTupleToHex } from '../engine/timeUtil';
import {
  AudioSegmentData,
  DraftProject,
  DraftSegment,
  DraftTrack,
  KeyframeProperty,
  TextSegmentData,
  VideoSegmentData,
} from '../engine/types';

interface SegmentInspectorProps {
  project: DraftProject;
  selectedTrack: DraftTrack | null;
  selectedSegment: DraftSegment | null;
  currentTimeUs: number;
  onUpdateProject: (patch: Partial<DraftProject>) => void;
  onUpdateTrack: (trackId: string, patch: Partial<DraftTrack>) => void;
  onUpdateSegment: (trackId: string, segmentId: string, updater: (seg: DraftSegment) => DraftSegment) => void;
  onDeleteSegment: (trackId: string, segmentId: string) => void;
}

const KEYFRAME_LABELS: { prop: KeyframeProperty; label: string; scope: ('video' | 'audio' | 'text' | 'sticker')[] }[] = [
  { prop: KeyframeProperty.position_x, label: 'Position X', scope: ['video', 'text', 'sticker'] },
  { prop: KeyframeProperty.position_y, label: 'Position Y', scope: ['video', 'text', 'sticker'] },
  { prop: KeyframeProperty.rotation, label: 'Rotation (deg)', scope: ['video', 'text', 'sticker'] },
  { prop: KeyframeProperty.uniform_scale, label: 'Uniform Scale', scope: ['video', 'text', 'sticker'] },
  { prop: KeyframeProperty.scale_x, label: 'Scale X', scope: ['video', 'text', 'sticker'] },
  { prop: KeyframeProperty.scale_y, label: 'Scale Y', scope: ['video', 'text', 'sticker'] },
  { prop: KeyframeProperty.alpha, label: 'Opacity', scope: ['video'] },
  { prop: KeyframeProperty.brightness, label: 'Brightness', scope: ['video'] },
  { prop: KeyframeProperty.contrast, label: 'Contrast', scope: ['video'] },
  { prop: KeyframeProperty.saturation, label: 'Saturation', scope: ['video'] },
  { prop: KeyframeProperty.volume, label: 'Volume', scope: ['video', 'audio'] },
];

export const SegmentInspector: React.FC<SegmentInspectorProps> = ({
  project,
  selectedTrack,
  selectedSegment,
  currentTimeUs,
  onUpdateProject,
  onUpdateTrack,
  onUpdateSegment,
  onDeleteSegment,
}) => {
  const [tab, setTab] = useState<'basic' | 'fx' | 'keyframes'>('basic');
  const [newKfProp, setNewKfProp] = useState<KeyframeProperty>(KeyframeProperty.position_x);
  const [newKfTimeSec, setNewKfTimeSec] = useState('0');
  const [newKfVal, setNewKfVal] = useState('0');

  if (!selectedTrack || !selectedSegment) {
    return (
      <div className="h-full flex flex-col bg-[#10141C] border-l border-[#1E2430] overflow-y-auto">
        <div className="px-4 py-3 border-b border-[#1E2430]">
          <h2 className="text-xs font-semibold text-[#E6E9F0]">Draft Settings</h2>
          <p className="text-[11px] text-[#7D879B] mt-0.5">
            Select a segment on the timeline to edit clip settings, effects, or keyframes.
          </p>
        </div>

        <div className="p-4 space-y-4">
          <label className="block">
            <span className="text-xs text-[#8D96A8]">Draft Name</span>
            <input
              type="text"
              value={project.name}
              onChange={(e) => onUpdateProject({ name: e.target.value })}
              className="mt-1 w-full px-2.5 py-1.5 text-xs rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0] focus:outline-none focus:border-[#00C4CC]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-[#8D96A8]">Width (px)</span>
              <input
                type="number"
                value={project.width}
                onChange={(e) => onUpdateProject({ width: Math.max(120, Number(e.target.value) || 1920) })}
                className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0]"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#8D96A8]">Height (px)</span>
              <input
                type="number"
                value={project.height}
                onChange={(e) => onUpdateProject({ height: Math.max(120, Number(e.target.value) || 1080) })}
                className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0]"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { label: '16:9 1080p', w: 1920, h: 1080 },
              { label: '9:16 Vertical', w: 1080, h: 1920 },
              { label: '1:1 Square', w: 1080, h: 1080 },
              { label: '4K UHD', w: 3840, h: 2160 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onUpdateProject({ width: preset.w, height: preset.h })}
                className="px-2 py-1 text-[11px] rounded border border-[#242B39] bg-[#141923] text-[#AAB3C4] hover:text-white hover:border-[#374258]"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <label className="block">
            <span className="text-xs text-[#8D96A8]">Frame Rate (FPS)</span>
            <select
              value={project.fps}
              onChange={(e) => onUpdateProject({ fps: Number(e.target.value) })}
              className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0]"
            >
              {[24, 25, 30, 50, 60].map((fps) => (
                <option key={fps} value={fps}>
                  {fps} fps
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center justify-between py-2 border-t border-[#1D2330] cursor-pointer">
            <div>
              <div className="text-xs font-medium text-[#D6DCE8]">Main Track Magnet</div>
              <div className="text-[11px] text-[#7D879B]">config.maintrack_adsorb</div>
            </div>
            <input
              type="checkbox"
              checked={project.maintrack_adsorb}
              onChange={(e) => onUpdateProject({ maintrack_adsorb: e.target.checked })}
              className="accent-[#00C4CC] w-4 h-4"
            />
          </label>

          {selectedTrack && (
            <div className="pt-3 border-t border-[#1D2330] space-y-3">
              <div className="text-xs font-semibold text-[#D6DCE8]">Selected Track</div>
              <label className="block">
                <span className="text-xs text-[#8D96A8]">Track Name</span>
                <input
                  type="text"
                  value={selectedTrack.name}
                  onChange={(e) => onUpdateTrack(selectedTrack.id, { name: e.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0]"
                />
              </label>
              <label className="block">
                <span className="text-xs text-[#8D96A8]">Relative Layer Index</span>
                <input
                  type="number"
                  value={selectedTrack.relative_index}
                  onChange={(e) =>
                    onUpdateTrack(selectedTrack.id, { relative_index: Number(e.target.value) || 0 })
                  }
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0]"
                />
              </label>
            </div>
          )}
        </div>
      </div>
    );
  }

  const update = (updater: (seg: DraftSegment) => DraftSegment) =>
    onUpdateSegment(selectedTrack.id, selectedSegment.id, updater);

  const startSec = Number((selectedSegment.target_timerange.start / SEC).toFixed(3));
  const durSec = Number((selectedSegment.target_timerange.duration / SEC).toFixed(3));

  const validKfProps = KEYFRAME_LABELS.filter((k) =>
    (k.scope as string[]).includes(selectedSegment.type),
  );

  return (
    <div className="h-full flex flex-col bg-[#10141C] border-l border-[#1E2430]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#1E2430] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#EDF1F7] truncate">{selectedSegment.label}</div>
          <div className="text-[11px] text-[#7D879B] font-mono">
            {selectedSegment.type} · {selectedTrack.name || selectedTrack.type}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onDeleteSegment(selectedTrack.id, selectedSegment.id)}
          className="p-1.5 rounded text-[#8D96A8] hover:text-[#E06C75] hover:bg-[#1E2430]"
          title="Delete segment"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Inspector Tabs */}
      <div className="flex border-b border-[#1E2430] bg-[#0D1017] px-2 pt-1.5 gap-1">
        {(
          [
            { id: 'basic', label: 'Timing & Clip' },
            { id: 'fx', label: selectedSegment.type === 'text' ? 'Style & FX' : 'Effects' },
            { id: 'keyframes', label: `Keyframes (${selectedSegment.keyframes.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-t transition-colors whitespace-nowrap shrink-0 ${
              tab === t.id
                ? 'bg-[#10141C] text-[#00C4CC] border-t border-x border-[#1E2430]'
                : 'text-[#8D96A8] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {tab === 'basic' && (
          <>
            {/* Common Timing */}
            <div className="space-y-3">
              <div className="text-[11px] font-semibold text-[#9AA4B8]">Timeline Range</div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-[11px] text-[#7D879B]">Start (s)</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={startSec}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      update((s) => ({
                        ...s,
                        target_timerange: { ...s.target_timerange, start: Math.round(val * SEC) },
                      }));
                    }}
                    className="mt-1 w-full px-2 py-1.5 font-mono tabular-nums rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0]"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-[#7D879B]">Duration (s)</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={durSec}
                    onChange={(e) => {
                      const val = Math.max(0.1, Number(e.target.value) || 0.1);
                      update((s) => ({
                        ...s,
                        target_timerange: { ...s.target_timerange, duration: Math.round(val * SEC) },
                      }));
                    }}
                    className="mt-1 w-full px-2 py-1.5 font-mono tabular-nums rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0]"
                  />
                </label>
              </div>
            </div>

            {/* Video / Audio Media Props */}
            {(selectedSegment.type === 'video' || selectedSegment.type === 'audio') && (
              <div className="pt-3 border-t border-[#1D2330] space-y-3">
                <div className="text-[11px] font-semibold text-[#9AA4B8]">Media & Speed</div>
                <label className="block">
                  <span className="text-[11px] text-[#7D879B]">Local Path (for CapCut)</span>
                  <input
                    type="text"
                    value={selectedSegment.material_path}
                    onChange={(e) =>
                      update((s) =>
                        s.type === 'video' || s.type === 'audio'
                          ? { ...s, material_path: e.target.value }
                          : s,
                      )
                    }
                    className="mt-1 w-full px-2 py-1.5 font-mono rounded bg-[#0B0E14] border border-[#242B39] text-[#D6DCE8]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-[11px] text-[#7D879B]">Speed ({selectedSegment.speed}x)</span>
                    <input
                      type="number"
                      step="0.25"
                      min="0.1"
                      max="10"
                      value={selectedSegment.speed}
                      onChange={(e) => {
                        const spd = Math.max(0.1, Number(e.target.value) || 1);
                        update((s) =>
                          s.type === 'video' || s.type === 'audio'
                            ? {
                                ...s,
                                speed: spd,
                                source_timerange: {
                                  ...s.source_timerange,
                                  duration: Math.round(s.target_timerange.duration * spd),
                                },
                              }
                            : s,
                        );
                      }}
                      className="mt-1 w-full px-2 py-1.5 font-mono tabular-nums rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-[#7D879B]">Volume ({Math.round(selectedSegment.volume * 100)}%)</span>
                    <input
                      type="range"
                      min={0}
                      max={2}
                      step={0.05}
                      value={selectedSegment.volume}
                      onChange={(e) =>
                        update((s) =>
                          s.type === 'video' || s.type === 'audio'
                            ? { ...s, volume: Number(e.target.value) }
                            : s,
                        )
                      }
                      className="mt-2.5 w-full accent-[#00C4CC]"
                    />
                  </label>
                </div>

                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-[#CBD3E3]">Change Pitch with Speed (is_tone_modify)</span>
                  <input
                    type="checkbox"
                    checked={selectedSegment.change_pitch}
                    onChange={(e) =>
                      update((s) =>
                        s.type === 'video' || s.type === 'audio'
                          ? { ...s, change_pitch: e.target.checked }
                          : s,
                      )
                    }
                    className="accent-[#00C4CC]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-[11px] text-[#7D879B]">Audio Fade In (s)</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={Number(((selectedSegment.fade?.in_duration ?? 0) / SEC).toFixed(2))}
                      onChange={(e) => {
                        const v = Math.max(0, Number(e.target.value) || 0) * SEC;
                        update((s) =>
                          s.type === 'video' || s.type === 'audio'
                            ? {
                                ...s,
                                fade: {
                                  in_duration: Math.round(v),
                                  out_duration: s.fade?.out_duration ?? 0,
                                },
                              }
                            : s,
                        );
                      }}
                      className="mt-1 w-full px-2 py-1.5 font-mono rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-[#7D879B]">Audio Fade Out (s)</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={Number(((selectedSegment.fade?.out_duration ?? 0) / SEC).toFixed(2))}
                      onChange={(e) => {
                        const v = Math.max(0, Number(e.target.value) || 0) * SEC;
                        update((s) =>
                          s.type === 'video' || s.type === 'audio'
                            ? {
                                ...s,
                                fade: {
                                  in_duration: s.fade?.in_duration ?? 0,
                                  out_duration: Math.round(v),
                                },
                              }
                            : s,
                        );
                      }}
                      className="mt-1 w-full px-2 py-1.5 font-mono rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0]"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Text Quick Content */}
            {selectedSegment.type === 'text' && (
              <div className="pt-3 border-t border-[#1D2330] space-y-2">
                <span className="text-[11px] font-semibold text-[#9AA4B8]">Text Content</span>
                <textarea
                  rows={3}
                  value={selectedSegment.text}
                  onChange={(e) =>
                    update((s) =>
                      s.type === 'text'
                        ? { ...s, text: e.target.value, label: e.target.value.slice(0, 20) || 'Text' }
                        : s,
                    )
                  }
                  className="w-full p-2 rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0] focus:outline-none focus:border-[#00C4CC]"
                />
              </div>
            )}

            {/* Sticker Resource ID */}
            {selectedSegment.type === 'sticker' && (
              <div className="pt-3 border-t border-[#1D2330] space-y-2">
                <label className="block">
                  <span className="text-[11px] text-[#7D879B]">Sticker Resource ID</span>
                  <input
                    type="text"
                    value={selectedSegment.resource_id}
                    onChange={(e) =>
                      update((s) =>
                        s.type === 'sticker' ? { ...s, resource_id: e.target.value } : s,
                      )
                    }
                    className="mt-1 w-full px-2 py-1.5 font-mono rounded bg-[#0B0E14] border border-[#242B39] text-[#E6E9F0]"
                  />
                </label>
              </div>
            )}

            {/* Clip Settings for visual segments */}
            {(selectedSegment.type === 'video' ||
              selectedSegment.type === 'text' ||
              selectedSegment.type === 'sticker') && (
              <div className="pt-3 border-t border-[#1D2330] space-y-3">
                <div className="text-[11px] font-semibold text-[#9AA4B8]">Clip Transform</div>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-[11px] text-[#7D879B]">Transform X</span>
                    <input
                      type="number"
                      step="0.05"
                      value={selectedSegment.clip_settings.transform_x}
                      onChange={(e) =>
                        update((s) =>
                          'clip_settings' in s
                            ? {
                                ...s,
                                clip_settings: { ...s.clip_settings, transform_x: Number(e.target.value) || 0 },
                              }
                            : s,
                        )
                      }
                      className="mt-1 w-full px-2 py-1.5 font-mono rounded bg-[#0B0E14] border border-[#242B39]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-[#7D879B]">Transform Y</span>
                    <input
                      type="number"
                      step="0.05"
                      value={selectedSegment.clip_settings.transform_y}
                      onChange={(e) =>
                        update((s) =>
                          'clip_settings' in s
                            ? {
                                ...s,
                                clip_settings: { ...s.clip_settings, transform_y: Number(e.target.value) || 0 },
                              }
                            : s,
                        )
                      }
                      className="mt-1 w-full px-2 py-1.5 font-mono rounded bg-[#0B0E14] border border-[#242B39]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-[#7D879B]">Scale X</span>
                    <input
                      type="number"
                      step="0.1"
                      value={selectedSegment.clip_settings.scale_x}
                      onChange={(e) =>
                        update((s) =>
                          'clip_settings' in s
                            ? {
                                ...s,
                                clip_settings: { ...s.clip_settings, scale_x: Number(e.target.value) || 1 },
                              }
                            : s,
                        )
                      }
                      className="mt-1 w-full px-2 py-1.5 font-mono rounded bg-[#0B0E14] border border-[#242B39]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-[#7D879B]">Scale Y</span>
                    <input
                      type="number"
                      step="0.1"
                      value={selectedSegment.clip_settings.scale_y}
                      onChange={(e) =>
                        update((s) =>
                          'clip_settings' in s
                            ? {
                                ...s,
                                clip_settings: { ...s.clip_settings, scale_y: Number(e.target.value) || 1 },
                              }
                            : s,
                        )
                      }
                      className="mt-1 w-full px-2 py-1.5 font-mono rounded bg-[#0B0E14] border border-[#242B39]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-[#7D879B]">Rotation (°)</span>
                    <input
                      type="number"
                      step="5"
                      value={selectedSegment.clip_settings.rotation}
                      onChange={(e) =>
                        update((s) =>
                          'clip_settings' in s
                            ? {
                                ...s,
                                clip_settings: { ...s.clip_settings, rotation: Number(e.target.value) || 0 },
                              }
                            : s,
                        )
                      }
                      className="mt-1 w-full px-2 py-1.5 font-mono rounded bg-[#0B0E14] border border-[#242B39]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-[#7D879B]">
                      Opacity ({Math.round(selectedSegment.clip_settings.alpha * 100)}%)
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={selectedSegment.clip_settings.alpha}
                      onChange={(e) =>
                        update((s) =>
                          'clip_settings' in s
                            ? {
                                ...s,
                                clip_settings: { ...s.clip_settings, alpha: Number(e.target.value) },
                              }
                            : s,
                        )
                      }
                      className="mt-2.5 w-full accent-[#00C4CC]"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-4 pt-1">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedSegment.clip_settings.flip_horizontal}
                      onChange={(e) =>
                        update((s) =>
                          'clip_settings' in s
                            ? {
                                ...s,
                                clip_settings: { ...s.clip_settings, flip_horizontal: e.target.checked },
                              }
                            : s,
                        )
                      }
                      className="accent-[#00C4CC]"
                    />
                    <span>Flip Horizontal</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedSegment.clip_settings.flip_vertical}
                      onChange={(e) =>
                        update((s) =>
                          'clip_settings' in s
                            ? {
                                ...s,
                                clip_settings: { ...s.clip_settings, flip_vertical: e.target.checked },
                              }
                            : s,
                        )
                      }
                      className="accent-[#00C4CC]"
                    />
                    <span>Flip Vertical</span>
                  </label>
                </div>
              </div>
            )}
          </>
        )}

        {tab === 'fx' && selectedSegment.type === 'video' && (
          <VideoFxSection seg={selectedSegment} update={update} />
        )}

        {tab === 'fx' && selectedSegment.type === 'audio' && (
          <AudioFxSection seg={selectedSegment} update={update} />
        )}

        {tab === 'fx' && selectedSegment.type === 'text' && (
          <TextStyleSection seg={selectedSegment} update={update} />
        )}

        {tab === 'fx' && selectedSegment.type === 'effect' && (
          <div className="space-y-3">
            <label className="block">
              <span className="text-[11px] text-[#7D879B]">Effect Category</span>
              <select
                value={selectedSegment.effect_category}
                onChange={(e) =>
                  update((s) => {
                    if (s.type !== 'effect') return s;
                    const cat = e.target.value as 'video_scene' | 'video_character';
                    const first =
                      cat === 'video_character'
                        ? METADATA.video_character_effects[0]
                        : METADATA.video_scene_effects[0];
                    return {
                      ...s,
                      effect_category: cat,
                      effect_key: first.key,
                      label: first.name,
                      params: [],
                    };
                  })
                }
                className="mt-1 w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
              >
                <option value="video_scene">VideoSceneEffectType</option>
                <option value="video_character">VideoCharacterEffectType</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] text-[#7D879B]">Effect Preset</span>
              <select
                value={selectedSegment.effect_key}
                onChange={(e) =>
                  update((s) =>
                    s.type === 'effect' ? { ...s, effect_key: e.target.value, label: e.target.value } : s,
                  )
                }
                className="mt-1 w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
              >
                {(selectedSegment.effect_category === 'video_character'
                  ? METADATA.video_character_effects
                  : METADATA.video_scene_effects
                )
                  .slice(0, 120)
                  .map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.name} {item.is_vip ? '(VIP)' : ''}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        )}

        {tab === 'fx' && selectedSegment.type === 'filter' && (
          <div className="space-y-3">
            <label className="block">
              <span className="text-[11px] text-[#7D879B]">Filter Preset (FilterType)</span>
              <select
                value={selectedSegment.filter_key}
                onChange={(e) =>
                  update((s) =>
                    s.type === 'filter' ? { ...s, filter_key: e.target.value, label: e.target.value } : s,
                  )
                }
                className="mt-1 w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
              >
                {METADATA.filters.slice(0, 150).map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] text-[#7D879B]">Intensity ({selectedSegment.intensity}%)</span>
              <input
                type="range"
                min={0}
                max={100}
                value={selectedSegment.intensity}
                onChange={(e) =>
                  update((s) =>
                    s.type === 'filter' ? { ...s, intensity: Number(e.target.value) } : s,
                  )
                }
                className="mt-2 w-full accent-[#00C4CC]"
              />
            </label>
          </div>
        )}

        {tab === 'fx' && selectedSegment.type === 'sticker' && (
          <div className="text-[#7D879B]">
            Sticker appearance is controlled by CapCut resource metadata ID and Clip Transform / Keyframes.
          </div>
        )}

        {tab === 'keyframes' && (
          <div className="space-y-4">
            {validKfProps.length === 0 ? (
              <div className="text-[#7D879B]">
                Effect and filter tracks do not support property keyframes in pyCapCut.
              </div>
            ) : (
              <>
                <div className="space-y-2.5 pb-3 border-b border-[#1D2330]">
                  <div className="text-[11px] font-semibold text-[#9AA4B8]">Add Keyframe</div>
                  <select
                    value={validKfProps.some((k) => k.prop === newKfProp) ? newKfProp : validKfProps[0].prop}
                    onChange={(e) => setNewKfProp(e.target.value as KeyframeProperty)}
                    className="w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
                  >
                    {validKfProps.map((k) => (
                      <option key={k.prop} value={k.prop}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[11px] text-[#7D879B]">Offset (s)</span>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={newKfTimeSec}
                        onChange={(e) => setNewKfTimeSec(e.target.value)}
                        className="mt-1 w-full px-2 py-1.5 font-mono rounded bg-[#0B0E14] border border-[#242B39]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-[#7D879B]">Value</span>
                      <input
                        type="number"
                        step="0.1"
                        value={newKfVal}
                        onChange={(e) => setNewKfVal(e.target.value)}
                        className="mt-1 w-full px-2 py-1.5 font-mono rounded bg-[#0B0E14] border border-[#242B39]"
                      />
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const relSec = Math.max(
                          0,
                          (currentTimeUs - selectedSegment.target_timerange.start) / SEC,
                        );
                        setNewKfTimeSec(relSec.toFixed(2));
                      }}
                      className="px-2.5 py-1.5 rounded border border-[#242B39] bg-[#141923] text-[#AAB3C4] hover:text-white"
                    >
                      Use Playhead
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const activeProp = validKfProps.some((k) => k.prop === newKfProp)
                          ? newKfProp
                          : validKfProps[0].prop;
                        update((s) => ({
                          ...s,
                          keyframes: [
                            ...s.keyframes,
                            {
                              id: `kf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                              property: activeProp,
                              time_offset: Math.max(0, Math.round((Number(newKfTimeSec) || 0) * SEC)),
                              value: Number(newKfVal) || 0,
                            },
                          ],
                        }));
                      }}
                      className="flex-1 px-3 py-1.5 rounded bg-[#00C4CC] text-[#061416] font-semibold hover:bg-[#18D6DE] flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Keyframe</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {selectedSegment.keyframes.length === 0 ? (
                    <div className="text-[#6E778A] py-4 text-center">No keyframes on this segment.</div>
                  ) : (
                    selectedSegment.keyframes
                      .slice()
                      .sort((a, b) => a.time_offset - b.time_offset)
                      .map((kf) => (
                        <div
                          key={kf.id}
                          className="flex items-center justify-between px-2.5 py-2 rounded bg-[#0C0F15] border border-[#1E2430]"
                        >
                          <div className="font-mono text-[11px]">
                            <span className="text-[#00C4CC]">{kf.property.replace('KFType', '')}</span>
                            <span className="text-[#6E778A]"> · </span>
                            <span className="text-[#D6DCE8]">{(kf.time_offset / SEC).toFixed(2)}s</span>
                            <span className="text-[#6E778A]"> → </span>
                            <span className="text-white">{kf.value}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              update((s) => ({
                                ...s,
                                keyframes: s.keyframes.filter((k) => k.id !== kf.id),
                              }))
                            }
                            className="p-1 text-[#6E778A] hover:text-[#E06C75]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const VideoFxSection: React.FC<{
  seg: VideoSegmentData;
  update: (updater: (s: DraftSegment) => DraftSegment) => void;
}> = ({ seg, update }) => {
  const introAnim = seg.animations.find((a) => a.slot === 'in');
  const outroAnim = seg.animations.find((a) => a.slot === 'out');

  const setAnim = (slot: 'in' | 'out', key: string) => {
    update((s) => {
      if (s.type !== 'video') return s;
      const rest = s.animations.filter((a) => a.slot !== slot);
      if (!key) return { ...s, animations: rest };
      return {
        ...s,
        animations: [...rest, { id: `anim-${slot}-${Date.now()}`, slot, animation_key: key }],
      };
    });
  };

  return (
    <div className="space-y-4">
      {/* Animations */}
      <div className="space-y-2.5">
        <div className="text-[11px] font-semibold text-[#9AA4B8]">Segment Animations</div>
        <label className="block">
          <span className="text-[11px] text-[#7D879B]">Intro (IntroType)</span>
          <select
            value={introAnim?.animation_key ?? ''}
            onChange={(e) => setAnim('in', e.target.value)}
            className="mt-1 w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
          >
            <option value="">None</option>
            {METADATA.video_intros.slice(0, 120).map((item) => (
              <option key={item.key} value={item.key}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-[11px] text-[#7D879B]">Outro (OutroType)</span>
          <select
            value={outroAnim?.animation_key ?? ''}
            onChange={(e) => setAnim('out', e.target.value)}
            className="mt-1 w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
          >
            <option value="">None</option>
            {METADATA.video_outros.slice(0, 120).map((item) => (
              <option key={item.key} value={item.key}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Transition */}
      <div className="pt-3 border-t border-[#1D2330] space-y-2">
        <div className="text-[11px] font-semibold text-[#9AA4B8]">Transition (to Next Clip)</div>
        <select
          value={seg.transition?.transition_key ?? ''}
          onChange={(e) =>
            update((s) =>
              s.type === 'video'
                ? {
                    ...s,
                    transition: e.target.value ? { transition_key: e.target.value } : undefined,
                  }
                : s,
            )
          }
          className="w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
        >
          <option value="">None</option>
          {METADATA.transitions.slice(0, 150).map((tr) => (
            <option key={tr.key} value={tr.key}>
              {tr.name}
            </option>
          ))}
        </select>
      </div>

      {/* Blend Mode */}
      <div className="pt-3 border-t border-[#1D2330] space-y-2">
        <div className="text-[11px] font-semibold text-[#9AA4B8]">Blend Mode (MixModeType)</div>
        <select
          value={seg.mix_mode_key ?? ''}
          onChange={(e) =>
            update((s) =>
              s.type === 'video' ? { ...s, mix_mode_key: e.target.value || undefined } : s,
            )
          }
          className="w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
        >
          <option value="">Normal</option>
          {METADATA.mix_modes.map((m) => (
            <option key={m.key} value={m.key}>
              {m.name}
            </option>
          ))}
        </select>
      </div>

      {/* Mask */}
      <div className="pt-3 border-t border-[#1D2330] space-y-2.5">
        <div className="text-[11px] font-semibold text-[#9AA4B8]">Mask (MaskType)</div>
        <select
          value={seg.mask?.mask_key ?? ''}
          onChange={(e) =>
            update((s) =>
              s.type === 'video'
                ? {
                    ...s,
                    mask: e.target.value
                      ? {
                          mask_key: e.target.value,
                          center_x: 0,
                          center_y: 0,
                          size: 0.5,
                          rotation: 0,
                          feather: 0,
                          invert: false,
                          round_corner: 0,
                        }
                      : undefined,
                  }
                : s,
            )
          }
          className="w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
        >
          <option value="">None</option>
          {METADATA.masks.map((m) => (
            <option key={m.key} value={m.key}>
              {m.name} ({m.resource_type})
            </option>
          ))}
        </select>

        {seg.mask && (
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[11px] text-[#7D879B]">Size ({Math.round(seg.mask.size * 100)}%)</span>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={seg.mask.size}
                onChange={(e) =>
                  update((s) =>
                    s.type === 'video' && s.mask
                      ? { ...s, mask: { ...s.mask, size: Number(e.target.value) } }
                      : s,
                  )
                }
                className="mt-1.5 w-full accent-[#00C4CC]"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-[#7D879B]">Feather ({seg.mask.feather})</span>
              <input
                type="range"
                min={0}
                max={100}
                value={seg.mask.feather}
                onChange={(e) =>
                  update((s) =>
                    s.type === 'video' && s.mask
                      ? { ...s, mask: { ...s.mask, feather: Number(e.target.value) } }
                      : s,
                  )
                }
                className="mt-1.5 w-full accent-[#00C4CC]"
              />
            </label>
          </div>
        )}
      </div>

      {/* Chroma Key */}
      <div className="pt-3 border-t border-[#1D2330] space-y-2.5">
        <label className="flex items-center justify-between cursor-pointer">
          <span className="text-[11px] font-semibold text-[#9AA4B8]">Chroma Keying</span>
          <input
            type="checkbox"
            checked={Boolean(seg.chroma)}
            onChange={(e) =>
              update((s) =>
                s.type === 'video'
                  ? {
                      ...s,
                      chroma: e.target.checked
                        ? { color: '#00fe00ff', intensity: 20, shadow: 0, edge_smooth: 0, spill: 0 }
                        : undefined,
                    }
                  : s,
              )
            }
            className="accent-[#00C4CC]"
          />
        </label>
        {seg.chroma && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={seg.chroma.color.slice(0, 7)}
                onChange={(e) =>
                  update((s) =>
                    s.type === 'video' && s.chroma
                      ? { ...s, chroma: { ...s.chroma, color: `${e.target.value}ff` } }
                      : s,
                  )
                }
                className="w-7 h-7 rounded bg-transparent border border-[#242B39]"
              />
              <input
                type="text"
                value={seg.chroma.color}
                onChange={(e) =>
                  update((s) =>
                    s.type === 'video' && s.chroma
                      ? { ...s, chroma: { ...s.chroma, color: e.target.value } }
                      : s,
                  )
                }
                className="flex-1 px-2 py-1 font-mono rounded bg-[#0B0E14] border border-[#242B39]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['intensity', 'shadow', 'edge_smooth', 'spill'] as const).map((field) => (
                <label key={field} className="block">
                  <span className="text-[11px] text-[#7D879B]">
                    {field} ({seg.chroma?.[field]})
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={seg.chroma?.[field] ?? 0}
                    onChange={(e) =>
                      update((s) =>
                        s.type === 'video' && s.chroma
                          ? {
                              ...s,
                              chroma: {
                                ...s.chroma,
                                [field]: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                              },
                            }
                          : s,
                      )
                    }
                    className="mt-1 w-full px-2 py-1 font-mono rounded bg-[#0B0E14] border border-[#242B39]"
                  />
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Background Filling */}
      <div className="pt-3 border-t border-[#1D2330] space-y-2">
        <div className="text-[11px] font-semibold text-[#9AA4B8]">Background Filling</div>
        <select
          value={seg.background_filling?.fill_type ?? ''}
          onChange={(e) =>
            update((s) =>
              s.type === 'video'
                ? {
                    ...s,
                    background_filling: e.target.value
                      ? {
                          fill_type: e.target.value as 'blur' | 'color',
                          blur: 0.0625,
                          color: '#000000ff',
                        }
                      : undefined,
                  }
                : s,
            )
          }
          className="w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
        >
          <option value="">None</option>
          <option value="blur">Canvas Blur</option>
          <option value="color">Solid Color</option>
        </select>
        {seg.background_filling?.fill_type === 'blur' && (
          <label className="block">
            <span className="text-[11px] text-[#7D879B]">
              Blur ({seg.background_filling.blur})
            </span>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.0125}
              value={seg.background_filling.blur}
              onChange={(e) =>
                update((s) =>
                  s.type === 'video' && s.background_filling
                    ? { ...s, background_filling: { ...s.background_filling, blur: Number(e.target.value) } }
                    : s,
                )
              }
              className="mt-1 w-full accent-[#00C4CC]"
            />
          </label>
        )}
        {seg.background_filling?.fill_type === 'color' && (
          <input
            type="color"
            value={seg.background_filling.color.slice(0, 7)}
            onChange={(e) =>
              update((s) =>
                s.type === 'video' && s.background_filling
                  ? { ...s, background_filling: { ...s.background_filling, color: `${e.target.value}ff` } }
                  : s,
              )
            }
            className="w-8 h-7 rounded bg-transparent border border-[#242B39]"
          />
        )}
      </div>

      {/* Filter */}
      <div className="pt-3 border-t border-[#1D2330] space-y-2">
        <div className="text-[11px] font-semibold text-[#9AA4B8]">Segment Filter</div>
        <select
          value={seg.filters[0]?.filter_key ?? ''}
          onChange={(e) =>
            update((s) =>
              s.type === 'video'
                ? {
                    ...s,
                    filters: e.target.value
                      ? [{ id: `flt-${Date.now()}`, filter_key: e.target.value, intensity: 70 }]
                      : [],
                  }
                : s,
            )
          }
          className="w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
        >
          <option value="">None</option>
          {METADATA.filters.slice(0, 150).map((f) => (
            <option key={f.key} value={f.key}>
              {f.name}
            </option>
          ))}
        </select>
        {seg.filters[0] && (
          <label className="block">
            <span className="text-[11px] text-[#7D879B]">Intensity ({seg.filters[0].intensity}%)</span>
            <input
              type="range"
              min={0}
              max={100}
              value={seg.filters[0].intensity}
              onChange={(e) =>
                update((s) =>
                  s.type === 'video' && s.filters[0]
                    ? {
                        ...s,
                        filters: [{ ...s.filters[0], intensity: Number(e.target.value) }],
                      }
                    : s,
                )
              }
              className="mt-1 w-full accent-[#00C4CC]"
            />
          </label>
        )}
      </div>
    </div>
  );
};

const AudioFxSection: React.FC<{
  seg: AudioSegmentData;
  update: (updater: (s: DraftSegment) => DraftSegment) => void;
}> = ({ seg, update }) => {
  const toneEff = seg.effects.find((e) => e.category === 'tone');
  const sceneEff = seg.effects.find((e) => e.category === 'audio_scene');

  const setAudioEffect = (category: 'tone' | 'audio_scene', key: string) => {
    update((s) => {
      if (s.type !== 'audio') return s;
      const rest = s.effects.filter((e) => e.category !== category);
      if (!key) return { ...s, effects: rest };
      return {
        ...s,
        effects: [...rest, { id: `aeff-${category}-${Date.now()}`, category, effect_key: key, params: [] }],
      };
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="text-[11px] font-semibold text-[#9AA4B8]">Voice Tone Effect (ToneEffectType)</div>
        <select
          value={toneEff?.effect_key ?? ''}
          onChange={(e) => setAudioEffect('tone', e.target.value)}
          className="w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
        >
          <option value="">None</option>
          {METADATA.tone_effects.map((item) => (
            <option key={item.key} value={item.key}>
              {item.name} {item.is_vip ? '(VIP)' : ''}
            </option>
          ))}
        </select>
      </div>

      <div className="pt-3 border-t border-[#1D2330] space-y-2">
        <div className="text-[11px] font-semibold text-[#9AA4B8]">Scene Audio Effect</div>
        <select
          value={sceneEff?.effect_key ?? ''}
          onChange={(e) => setAudioEffect('audio_scene', e.target.value)}
          className="w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
        >
          <option value="">None</option>
          {METADATA.audio_scene_effects.slice(0, 120).map((item) => (
            <option key={item.key} value={item.key}>
              {item.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};

const TextStyleSection: React.FC<{
  seg: TextSegmentData;
  update: (updater: (s: DraftSegment) => DraftSegment) => void;
}> = ({ seg, update }) => {
  const introAnim = seg.animations.find((a) => a.slot === 'in');
  const outroAnim = seg.animations.find((a) => a.slot === 'out');
  const loopAnim = seg.animations.find((a) => a.slot === 'loop');

  const setTextAnim = (slot: 'in' | 'out' | 'loop', key: string) => {
    update((s) => {
      if (s.type !== 'text') return s;
      const rest = s.animations.filter((a) => a.slot !== slot);
      if (!key) return { ...s, animations: rest };
      return {
        ...s,
        animations: [...rest, { id: `tanim-${slot}-${Date.now()}`, slot, animation_key: key }],
      };
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <div className="text-[11px] font-semibold text-[#9AA4B8]">Typography & Color</div>
        <label className="block">
          <span className="text-[11px] text-[#7D879B]">Font (FontType)</span>
          <select
            value={seg.font_key ?? ''}
            onChange={(e) =>
              update((s) => (s.type === 'text' ? { ...s, font_key: e.target.value || undefined } : s))
            }
            className="mt-1 w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
          >
            <option value="">System Default</option>
            {METADATA.fonts.slice(0, 180).map((f) => (
              <option key={f.key} value={f.key}>
                {f.name}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-3 gap-2">
          <label className="block">
            <span className="text-[11px] text-[#7D879B]">Size</span>
            <input
              type="number"
              step="0.5"
              min="2"
              max="36"
              value={seg.style.size}
              onChange={(e) =>
                update((s) =>
                  s.type === 'text' ? { ...s, style: { ...s.style, size: Number(e.target.value) || 8 } } : s,
                )
              }
              className="mt-1 w-full px-2 py-1.5 font-mono rounded bg-[#0B0E14] border border-[#242B39]"
            />
          </label>
          <label className="block">
            <span className="text-[11px] text-[#7D879B]">Color</span>
            <input
              type="color"
              value={rgbTupleToHex(seg.style.color)}
              onChange={(e) =>
                update((s) =>
                  s.type === 'text'
                    ? { ...s, style: { ...s.style, color: hexToRgbTuple(e.target.value) } }
                    : s,
                )
              }
              className="mt-1 w-full h-8 rounded bg-[#0B0E14] border border-[#242B39] cursor-pointer"
            />
          </label>
          <label className="block">
            <span className="text-[11px] text-[#7D879B]">Align</span>
            <select
              value={seg.style.align}
              onChange={(e) =>
                update((s) =>
                  s.type === 'text'
                    ? { ...s, style: { ...s.style, align: Number(e.target.value) as 0 | 1 | 2 } }
                    : s,
                )
              }
              className="mt-1 w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
            >
              <option value={0}>Left</option>
              <option value={1}>Center</option>
              <option value={2}>Right</option>
            </select>
          </label>
        </div>

        <div className="flex items-center gap-3 pt-1">
          {(
            [
              ['bold', 'Bold'],
              ['italic', 'Italic'],
              ['underline', 'Underline'],
              ['auto_wrapping', 'Auto Wrap'],
            ] as const
          ).map(([field, label]) => (
            <label key={field} className="flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={seg.style[field]}
                onChange={(e) =>
                  update((s) =>
                    s.type === 'text'
                      ? { ...s, style: { ...s.style, [field]: e.target.checked } }
                      : s,
                  )
                }
                className="accent-[#00C4CC]"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Text Decorations */}
      <div className="pt-3 border-t border-[#1D2330] space-y-2.5">
        <div className="text-[11px] font-semibold text-[#9AA4B8]">Stroke, Background & Shadow</div>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(seg.border?.enabled)}
              onChange={(e) =>
                update((s) =>
                  s.type === 'text'
                    ? {
                        ...s,
                        border: {
                          enabled: e.target.checked,
                          alpha: 1,
                          color: [0, 0, 0],
                          width: 40,
                        },
                      }
                    : s,
                )
              }
              className="accent-[#00C4CC]"
            />
            <span>Stroke</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(seg.background?.enabled)}
              onChange={(e) =>
                update((s) =>
                  s.type === 'text'
                    ? {
                        ...s,
                        background: {
                          enabled: e.target.checked,
                          style: 1,
                          alpha: 0.85,
                          color: '#000000',
                          round_radius: 0.2,
                          height: 0.14,
                          width: 0.14,
                          horizontal_offset: 0.5,
                          vertical_offset: 0.5,
                        },
                      }
                    : s,
                )
              }
              className="accent-[#00C4CC]"
            />
            <span>Background</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(seg.shadow?.enabled)}
              onChange={(e) =>
                update((s) =>
                  s.type === 'text'
                    ? {
                        ...s,
                        shadow: {
                          enabled: e.target.checked,
                          alpha: 0.9,
                          color: [0, 0, 0],
                          diffuse: 15,
                          distance: 5,
                          angle: -45,
                        },
                      }
                    : s,
                )
              }
              className="accent-[#00C4CC]"
            />
            <span>Shadow</span>
          </label>
        </div>
      </div>

      {/* Text Bubble & Fancy Text */}
      <div className="pt-3 border-t border-[#1D2330] space-y-2.5">
        <div className="text-[11px] font-semibold text-[#9AA4B8]">Bubble & Fancy Text IDs</div>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-[11px] text-[#7D879B]">Bubble Effect ID</span>
            <input
              type="text"
              value={seg.bubble?.effect_id ?? ''}
              onChange={(e) =>
                update((s) =>
                  s.type === 'text'
                    ? {
                        ...s,
                        bubble: e.target.value
                          ? {
                              effect_id: e.target.value,
                              resource_id: s.bubble?.resource_id || e.target.value,
                            }
                          : undefined,
                      }
                    : s,
                )
              }
              placeholder="e.g. 7446997603268496646"
              className="mt-1 w-full px-2 py-1 font-mono rounded bg-[#0B0E14] border border-[#242B39]"
            />
          </label>
          <label className="block">
            <span className="text-[11px] text-[#7D879B]">Fancy Text ID</span>
            <input
              type="text"
              value={seg.fancy_effect_id ?? ''}
              onChange={(e) =>
                update((s) =>
                  s.type === 'text'
                    ? { ...s, fancy_effect_id: e.target.value || undefined }
                    : s,
                )
              }
              placeholder="e.g. 7336825073334078725"
              className="mt-1 w-full px-2 py-1 font-mono rounded bg-[#0B0E14] border border-[#242B39]"
            />
          </label>
        </div>
      </div>

      {/* Text Animations */}
      <div className="pt-3 border-t border-[#1D2330] space-y-2.5">
        <div className="text-[11px] font-semibold text-[#9AA4B8]">Text Animations</div>
        <label className="block">
          <span className="text-[11px] text-[#7D879B]">Intro (TextIntro)</span>
          <select
            value={introAnim?.animation_key ?? ''}
            onChange={(e) => setTextAnim('in', e.target.value)}
            className="mt-1 w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
          >
            <option value="">None</option>
            {METADATA.text_intros.slice(0, 120).map((a) => (
              <option key={a.key} value={a.key}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-[11px] text-[#7D879B]">Outro (TextOutro)</span>
          <select
            value={outroAnim?.animation_key ?? ''}
            onChange={(e) => setTextAnim('out', e.target.value)}
            className="mt-1 w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
          >
            <option value="">None</option>
            {METADATA.text_outros.slice(0, 100).map((a) => (
              <option key={a.key} value={a.key}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-[11px] text-[#7D879B]">Loop (TextLoopAnim)</span>
          <select
            value={loopAnim?.animation_key ?? ''}
            onChange={(e) => setTextAnim('loop', e.target.value)}
            className="mt-1 w-full px-2 py-1.5 rounded bg-[#0B0E14] border border-[#242B39]"
          >
            <option value="">None</option>
            {METADATA.text_loops.map((a) => (
              <option key={a.key} value={a.key}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
};
