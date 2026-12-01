import React, { useEffect, useMemo, useRef } from 'react';
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { SEC, formatTimecode, rgbTupleToHex, timerangeEnd } from '../engine/timeUtil';
import {
  DraftProject,
  KeyframeItem,
  KeyframeProperty,
  TextSegmentData,
  VideoSegmentData,
} from '../engine/types';

interface PreviewPlayerProps {
  project: DraftProject;
  currentTimeUs: number;
  durationUs: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSeek: (us: number) => void;
}

function interpolateKeyframes(
  keyframes: KeyframeItem[],
  prop: KeyframeProperty,
  relTimeUs: number,
  fallback: number,
): number {
  const list = keyframes
    .filter((k) => k.property === prop || (prop === KeyframeProperty.scale_x && k.property === KeyframeProperty.uniform_scale))
    .sort((a, b) => a.time_offset - b.time_offset);

  if (list.length === 0) return fallback;
  if (relTimeUs <= list[0].time_offset) return list[0].value;
  if (relTimeUs >= list[list.length - 1].time_offset) return list[list.length - 1].value;

  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i];
    const b = list[i + 1];
    if (relTimeUs >= a.time_offset && relTimeUs <= b.time_offset) {
      const span = b.time_offset - a.time_offset;
      if (span <= 0) return b.value;
      const t = (relTimeUs - a.time_offset) / span;
      return a.value + (b.value - a.value) * t;
    }
  }
  return fallback;
}

export const PreviewPlayer: React.FC<PreviewPlayerProps> = ({
  project,
  currentTimeUs,
  durationUs,
  isPlaying,
  onTogglePlay,
  onSeek,
}) => {
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const audioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());

  // Collect all active visual and audio segments at currentTimeUs
  const activeVideoLayers = useMemo(() => {
    const layers: { trackIdx: number; seg: VideoSegmentData; relTime: number }[] = [];
    project.tracks
      .filter((t) => t.type === 'video' && !t.mute)
      .sort((a, b) => a.relative_index - b.relative_index)
      .forEach((track, trackIdx) => {
        for (const seg of track.segments) {
          if (seg.type !== 'video') continue;
          if (
            currentTimeUs >= seg.target_timerange.start &&
            currentTimeUs < timerangeEnd(seg.target_timerange)
          ) {
            layers.push({
              trackIdx,
              seg,
              relTime: currentTimeUs - seg.target_timerange.start,
            });
          }
        }
      });
    return layers;
  }, [project.tracks, currentTimeUs]);

  const activeTextLayers = useMemo(() => {
    const layers: { seg: TextSegmentData; relTime: number }[] = [];
    project.tracks
      .filter((t) => t.type === 'text' && !t.mute)
      .sort((a, b) => a.relative_index - b.relative_index)
      .forEach((track) => {
        for (const seg of track.segments) {
          if (seg.type !== 'text') continue;
          if (
            currentTimeUs >= seg.target_timerange.start &&
            currentTimeUs < timerangeEnd(seg.target_timerange)
          ) {
            layers.push({
              seg,
              relTime: currentTimeUs - seg.target_timerange.start,
            });
          }
        }
      });
    return layers;
  }, [project.tracks, currentTimeUs]);

  const allAudioSegments = useMemo(() => {
    const items: {
      id: string;
      preview_url: string;
      start: number;
      end: number;
      sourceStart: number;
      speed: number;
      volume: number;
      fadeIn: number;
      fadeOut: number;
      mute: boolean;
    }[] = [];
    for (const track of project.tracks) {
      if (track.type !== 'audio') continue;
      for (const seg of track.segments) {
        if (seg.type === 'audio' && seg.preview_url) {
          items.push({
            id: seg.id,
            preview_url: seg.preview_url,
            start: seg.target_timerange.start,
            end: timerangeEnd(seg.target_timerange),
            sourceStart: seg.source_timerange.start,
            speed: seg.speed,
            volume: seg.volume,
            fadeIn: seg.fade?.in_duration ?? 0,
            fadeOut: seg.fade?.out_duration ?? 0,
            mute: track.mute,
          });
        }
      }
    }
    return items;
  }, [project.tracks]);

  // Sync HTML5 video elements to playhead
  useEffect(() => {
    for (const layer of activeVideoLayers) {
      const el = videoRefs.current.get(layer.seg.id);
      if (!el) continue;
      const targetMediaSec =
        (layer.seg.source_timerange.start + layer.relTime * layer.seg.speed) / SEC;
      el.playbackRate = Math.max(0.25, Math.min(4, layer.seg.speed));
      el.volume = Math.max(0, Math.min(1, layer.seg.volume));
      if (Math.abs(el.currentTime - targetMediaSec) > 0.15) {
        try {
          el.currentTime = Math.max(0, targetMediaSec);
        } catch {
          // ignore media seek errors before metadata load
        }
      }
      if (isPlaying && el.paused) {
        el.play().catch(() => {});
      } else if (!isPlaying && !el.paused) {
        el.pause();
      }
    }
  }, [activeVideoLayers, isPlaying]);

  // Sync HTML5 audio elements to playhead
  useEffect(() => {
    for (const item of allAudioSegments) {
      const el = audioRefs.current.get(item.id);
      if (!el) continue;
      const inRange = !item.mute && currentTimeUs >= item.start && currentTimeUs < item.end;
      if (inRange) {
        const relUs = currentTimeUs - item.start;
        const durUs = item.end - item.start;
        let vol = item.volume;
        if (item.fadeIn > 0 && relUs < item.fadeIn) {
          vol *= relUs / item.fadeIn;
        }
        if (item.fadeOut > 0 && durUs - relUs < item.fadeOut) {
          vol *= Math.max(0, (durUs - relUs) / item.fadeOut);
        }
        el.volume = Math.max(0, Math.min(1, vol));
        el.playbackRate = Math.max(0.25, Math.min(4, item.speed));
        const targetSec = (item.sourceStart + relUs * item.speed) / SEC;
        if (Math.abs(el.currentTime - targetSec) > 0.2) {
          try {
            el.currentTime = Math.max(0, targetSec);
          } catch {
            // ignore seek before ready
          }
        }
        if (isPlaying && el.paused) {
          el.play().catch(() => {});
        } else if (!isPlaying && !el.paused) {
          el.pause();
        }
      } else if (!el.paused) {
        el.pause();
      }
    }
  }, [allAudioSegments, currentTimeUs, isPlaying]);

  const aspectRatio = project.width / Math.max(1, project.height);
  const frameStepUs = Math.round(SEC / Math.max(1, project.fps));

  return (
    <div className="flex flex-col h-full bg-[#0E1117] border-b border-[#222834]">
      {/* Hidden Audio Elements */}
      {allAudioSegments.map((item) => (
        <audio
          key={item.id}
          src={item.preview_url}
          preload="auto"
          ref={(el) => {
            if (el) audioRefs.current.set(item.id, el);
            else audioRefs.current.delete(item.id);
          }}
        />
      ))}

      {/* Viewport Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[#1D222D] text-xs text-[#8D96A8]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-medium text-[#D6DCE8] truncate">{project.name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {project.width}×{project.height}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{project.fps} fps</span>
        </div>
        <div className="font-mono tabular-nums text-[#E6E9F0]">
          {formatTimecode(currentTimeUs, project.fps)}{' '}
          <span className="text-[#6E778A]">/ {formatTimecode(durationUs, project.fps)}</span>
        </div>
      </div>

      {/* Stage Canvas */}
      <div className="flex-1 flex items-center justify-center p-4 min-h-0 overflow-hidden bg-[#090B0F]">
        <div
          className="relative bg-black overflow-hidden border border-[#242A36] shadow-2xl max-h-full max-w-full"
          style={{
            aspectRatio: `${aspectRatio}`,
            height: aspectRatio >= 1 ? '100%' : '100%',
            width: aspectRatio >= 1 ? 'auto' : 'auto',
          }}
        >
          {activeVideoLayers.length === 0 && activeTextLayers.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-xs text-[#6B7487] select-none px-4 text-center">
              <span>No active visual segment at {formatTimecode(currentTimeUs, project.fps)}</span>
            </div>
          )}

          {/* Render active video/image layers */}
          {activeVideoLayers.map(({ seg, relTime }) => {
            const tx = interpolateKeyframes(
              seg.keyframes,
              KeyframeProperty.position_x,
              relTime,
              seg.clip_settings.transform_x,
            );
            const ty = interpolateKeyframes(
              seg.keyframes,
              KeyframeProperty.position_y,
              relTime,
              seg.clip_settings.transform_y,
            );
            const sx = interpolateKeyframes(
              seg.keyframes,
              KeyframeProperty.scale_x,
              relTime,
              seg.clip_settings.scale_x,
            );
            const sy = interpolateKeyframes(
              seg.keyframes,
              KeyframeProperty.scale_y,
              relTime,
              seg.clip_settings.scale_y,
            );
            const rot = interpolateKeyframes(
              seg.keyframes,
              KeyframeProperty.rotation,
              relTime,
              seg.clip_settings.rotation,
            );
            const alpha = interpolateKeyframes(
              seg.keyframes,
              KeyframeProperty.alpha,
              relTime,
              seg.clip_settings.alpha,
            );

            const isGifOrImage =
              seg.material_type === 'photo' ||
              seg.material_name.toLowerCase().endsWith('.gif') ||
              seg.material_name.toLowerCase().endsWith('.png') ||
              seg.material_name.toLowerCase().endsWith('.jpg') ||
              seg.material_name.toLowerCase().endsWith('.jpeg') ||
              seg.material_name.toLowerCase().endsWith('.webp');

            const flipX = seg.clip_settings.flip_horizontal ? -1 : 1;
            const flipY = seg.clip_settings.flip_vertical ? -1 : 1;

            const mixBlendMap: Record<string, React.CSSProperties['mixBlendMode']> = {
              正片叠底: 'multiply',
              颜色减淡: 'color-dodge',
              颜色加深: 'color-burn',
              柔光: 'soft-light',
              强光: 'hard-light',
              滤色: 'screen',
              叠加: 'overlay',
              变亮: 'lighten',
              变暗: 'darken',
            };

            const transformStr = `translate(${tx * 50}%, ${-ty * 50}%) rotate(${rot}deg) scale(${sx * flipX}, ${sy * flipY})`;

            return (
              <div
                key={seg.id}
                className="absolute inset-0 flex items-center justify-center overflow-hidden"
                style={{
                  opacity: Math.max(0, Math.min(1, alpha)),
                  mixBlendMode: seg.mix_mode_key ? mixBlendMap[seg.mix_mode_key] : undefined,
                }}
              >
                {/* Background Filling Preview */}
                {seg.background_filling?.fill_type === 'color' && (
                  <div
                    className="absolute inset-0"
                    style={{ backgroundColor: seg.background_filling.color.slice(0, 7) }}
                  />
                )}
                {seg.background_filling?.fill_type === 'blur' && seg.preview_url && (
                  <img
                    src={seg.preview_url}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover scale-110 opacity-60"
                    style={{ filter: `blur(${Math.max(8, seg.background_filling.blur * 60)}px)` }}
                  />
                )}

                <div
                  className="relative w-full h-full flex items-center justify-center"
                  style={{
                    transform: transformStr,
                    clipPath:
                      seg.mask?.mask_key === '圆形'
                        ? `circle(${Math.round((seg.mask.size ?? 0.5) * 50)}% at 50% 50%)`
                        : seg.mask?.mask_key === '矩形'
                          ? `inset(${Math.round(((1 - (seg.mask.size ?? 0.5)) / 2) * 100)}% round ${Math.round(seg.mask.round_corner)}px)`
                          : undefined,
                  }}
                >
                  {seg.preview_url ? (
                    isGifOrImage ? (
                      <img
                        src={seg.preview_url}
                        alt={seg.material_name}
                        className="max-w-full max-h-full object-contain"
                      />
                    ) : (
                      <video
                        src={seg.preview_url}
                        playsInline
                        muted={false}
                        className="w-full h-full object-contain"
                        ref={(el) => {
                          if (el) videoRefs.current.set(seg.id, el);
                          else videoRefs.current.delete(seg.id);
                        }}
                      />
                    )
                  ) : (
                    <div className="w-full h-full bg-[#161B26] flex flex-col items-center justify-center text-xs text-[#9AA4B8] border border-[#2B3345]">
                      <span className="font-medium text-[#E6E9F0]">{seg.material_name}</span>
                      <span className="font-mono text-[11px] text-[#6E778A] mt-1">
                        {seg.width}×{seg.height} · Local path reference
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Render active text layers */}
          {activeTextLayers.map(({ seg, relTime }) => {
            const tx = interpolateKeyframes(
              seg.keyframes,
              KeyframeProperty.position_x,
              relTime,
              seg.clip_settings.transform_x,
            );
            const ty = interpolateKeyframes(
              seg.keyframes,
              KeyframeProperty.position_y,
              relTime,
              seg.clip_settings.transform_y,
            );
            const sx = interpolateKeyframes(
              seg.keyframes,
              KeyframeProperty.scale_x,
              relTime,
              seg.clip_settings.scale_x,
            );
            const sy = interpolateKeyframes(
              seg.keyframes,
              KeyframeProperty.scale_y,
              relTime,
              seg.clip_settings.scale_y,
            );
            const rot = interpolateKeyframes(
              seg.keyframes,
              KeyframeProperty.rotation,
              relTime,
              seg.clip_settings.rotation,
            );

            const colorHex = rgbTupleToHex(seg.style.color);
            const alignMap = ['left', 'center', 'right'] as const;
            const fontSizePx = Math.max(11, seg.style.size * 2.6);

            const textShadow = seg.shadow?.enabled
              ? `${Math.round(seg.shadow.distance * 0.6)}px ${Math.round(seg.shadow.distance * 0.6)}px ${Math.round(seg.shadow.diffuse * 0.2)}px ${rgbTupleToHex(seg.shadow.color)}`
              : '0 2px 6px rgba(0,0,0,0.85)';

            const strokeStyle = seg.border?.enabled
              ? `${Math.max(1, seg.border.width * 0.04)}px ${rgbTupleToHex(seg.border.color)}`
              : undefined;

            return (
              <div
                key={seg.id}
                className="absolute inset-0 pointer-events-none flex items-center justify-center"
                style={{
                  transform: `translate(${tx * 50}%, ${-ty * 50}%) rotate(${rot}deg) scale(${sx}, ${sy})`,
                  opacity: seg.style.alpha * seg.clip_settings.alpha,
                }}
              >
                <div
                  className="px-3 py-1 rounded whitespace-pre-wrap"
                  style={{
                    color: colorHex,
                    fontSize: `${fontSizePx}px`,
                    fontWeight: seg.style.bold ? 700 : 500,
                    fontStyle: seg.style.italic ? 'italic' : 'normal',
                    textDecoration: seg.style.underline ? 'underline' : 'none',
                    textAlign: alignMap[seg.style.align],
                    maxWidth: seg.style.auto_wrapping
                      ? `${Math.round(seg.style.max_line_width * 100)}%`
                      : '92%',
                    textShadow,
                    WebkitTextStroke: strokeStyle,
                    backgroundColor: seg.background?.enabled
                      ? seg.background.color
                      : seg.bubble?.effect_id
                        ? 'rgba(15, 23, 42, 0.55)'
                        : 'transparent',
                    borderRadius: seg.background?.enabled
                      ? `${Math.round(seg.background.round_radius * 20)}px`
                      : '6px',
                    letterSpacing: `${seg.style.letter_spacing * 0.5}px`,
                    lineHeight: 1.35 + seg.style.line_spacing * 0.05,
                  }}
                >
                  {seg.text}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Transport Bar */}
      <div className="flex items-center justify-between px-4 py-2 border-t border-[#1D222D] bg-[#11151D]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSeek(0)}
            className="p-1.5 rounded text-[#9AA4B8] hover:text-white hover:bg-[#1C2230] transition-colors"
            title="Jump to start"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.max(0, currentTimeUs - frameStepUs))}
            className="p-1.5 rounded text-[#9AA4B8] hover:text-white hover:bg-[#1C2230] transition-colors"
            title="Previous frame"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className="px-3 py-1.5 rounded bg-[#00C4CC] text-[#071416] hover:bg-[#18D6DE] font-medium text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.min(durationUs, currentTimeUs + frameStepUs))}
            className="p-1.5 rounded text-[#9AA4B8] hover:text-white hover:bg-[#1C2230] transition-colors"
            title="Next frame"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-3 flex-1 max-w-md mx-4">
          <input
            type="range"
            min={0}
            max={Math.max(SEC, durationUs)}
            step={frameStepUs}
            value={Math.min(currentTimeUs, Math.max(SEC, durationUs))}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="Timeline playhead"
            className="w-full accent-[#00C4CC] h-1 bg-[#252C3A] rounded-lg cursor-pointer"
          />
        </div>

        <div className="text-xs text-[#7D879B] font-mono tabular-nums whitespace-nowrap shrink-0">
          {project.maintrack_adsorb ? 'Magnet On' : 'Magnet Off'}
        </div>
      </div>
    </div>
  );
};
