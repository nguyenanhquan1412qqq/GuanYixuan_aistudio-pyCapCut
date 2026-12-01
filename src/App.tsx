import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExportCodeView } from './components/ExportCodeView';
import { MetadataBrowserView } from './components/MetadataBrowserView';
import { PreviewPlayer } from './components/PreviewPlayer';
import { SegmentInspector } from './components/SegmentInspector';
import { SrtImportModal } from './components/SrtImportModal';
import { TemplateModeView } from './components/TemplateModeView';
import { TimelineEditor } from './components/TimelineEditor';
import { createDemoProject, defaultClipSettings, defaultTextStyle } from './engine/demoProject';
import { downloadDraftZip, getProjectDuration } from './engine/draftExporter';
import { METADATA } from './engine/metadata';
import { SEC, hexToRgbTuple, parseSrt, timerangeEnd, trangeSeconds } from './engine/timeUtil';
import {
  DraftProject,
  DraftSegment,
  DraftTrack,
  MetadataCatalog,
  TextSegmentData,
  TrackType,
} from './engine/types';

type ActiveView = 'timeline' | 'template' | 'metadata' | 'export';

export function App() {
  const [activeView, setActiveView] = useState<ActiveView>('timeline');
  const [project, setProject] = useState<DraftProject>(() => createDemoProject());
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>('track-video-1');
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>('seg-video-demo');
  const [currentTimeUs, setCurrentTimeUs] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [zoomPxPerSec, setZoomPxPerSec] = useState<number>(110);
  const [srtModalOpen, setSrtModalOpen] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const lastTickRef = useRef<number | null>(null);
  const durationUs = useMemo(() => Math.max(SEC, getProjectDuration(project)), [project]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2400);
  };

  // Playback animation loop
  useEffect(() => {
    if (!isPlaying) {
      lastTickRef.current = null;
      return;
    }
    let rafId = 0;
    const step = (now: number) => {
      if (lastTickRef.current !== null) {
        const deltaMs = now - lastTickRef.current;
        setCurrentTimeUs((prev) => {
          const next = prev + Math.round(deltaMs * 1000);
          if (next >= durationUs) {
            setIsPlaying(false);
            return 0;
          }
          return next;
        });
      }
      lastTickRef.current = now;
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, durationUs]);

  // Pause when leaving timeline view
  useEffect(() => {
    if (activeView !== 'timeline' && isPlaying) {
      setIsPlaying(false);
    }
  }, [activeView, isPlaying]);

  const selectedTrack = useMemo(
    () => project.tracks.find((t) => t.id === selectedTrackId) ?? null,
    [project.tracks, selectedTrackId],
  );

  const selectedSegment = useMemo(() => {
    if (!selectedTrack || !selectedSegmentId) return null;
    return selectedTrack.segments.find((s) => s.id === selectedSegmentId) ?? null;
  }, [selectedTrack, selectedSegmentId]);

  const handleUpdateProject = (patch: Partial<DraftProject>) => {
    setProject((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdateTrack = (trackId: string, patch: Partial<DraftTrack>) => {
    setProject((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, ...patch } : t)),
    }));
  };

  const handleUpdateSegment = (
    trackId: string,
    segmentId: string,
    updater: (seg: DraftSegment) => DraftSegment,
  ) => {
    setProject((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) =>
        t.id === trackId
          ? {
              ...t,
              segments: t.segments.map((s) => (s.id === segmentId ? updater(s) : s)),
            }
          : t,
      ),
    }));
  };

  const handleDeleteSegment = (trackId: string, segmentId: string) => {
    setProject((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) =>
        t.id === trackId
          ? { ...t, segments: t.segments.filter((s) => s.id !== segmentId) }
          : t,
      ),
    }));
    if (selectedSegmentId === segmentId) {
      setSelectedSegmentId(null);
    }
  };

  const handleAddTrack = (type: TrackType) => {
    const count = project.tracks.filter((t) => t.type === type).length;
    const newTrack: DraftTrack = {
      id: `track-${type}-${Date.now()}`,
      type,
      name: `${type.charAt(0).toUpperCase() + type.slice(1)} ${count + 1}`,
      relative_index: count,
      mute: false,
      segments: [],
    };
    setProject((prev) => ({
      ...prev,
      tracks: [newTrack, ...prev.tracks],
    }));
    setSelectedTrackId(newTrack.id);
    setSelectedSegmentId(null);
  };

  const handleDeleteTrack = (trackId: string) => {
    setProject((prev) => ({
      ...prev,
      tracks: prev.tracks.filter((t) => t.id !== trackId),
    }));
    if (selectedTrackId === trackId) {
      setSelectedTrackId(null);
      setSelectedSegmentId(null);
    }
  };

  const handleToggleTrackMute = (trackId: string) => {
    setProject((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, mute: !t.mute } : t)),
    }));
  };

  const handleAddSegmentToTrack = (trackId: string) => {
    const track = project.tracks.find((t) => t.id === trackId);
    if (!track) return;

    const endUs = track.segments.reduce(
      (max, s) => Math.max(max, timerangeEnd(s.target_timerange)),
      0,
    );
    const id = `seg-${track.type}-${Date.now()}`;
    let newSeg: DraftSegment;

    if (track.type === 'video') {
      newSeg = {
        id,
        type: 'video',
        label: 'video.mp4',
        material_name: 'video.mp4',
        material_path: 'readme_assets/tutorial/video.mp4',
        preview_url: '/tutorial/video.mp4',
        material_type: 'video',
        material_duration: 5 * SEC,
        width: 1920,
        height: 1080,
        source_timerange: trangeSeconds(0, { duration: 3 }),
        target_timerange: { start: endUs, duration: 3 * SEC },
        speed: 1.0,
        volume: 1.0,
        change_pitch: false,
        clip_settings: defaultClipSettings(),
        animations: [],
        effects: [],
        filters: [],
        keyframes: [],
      };
    } else if (track.type === 'audio') {
      newSeg = {
        id,
        type: 'audio',
        label: 'audio.mp3',
        material_name: 'audio.mp3',
        material_path: 'readme_assets/tutorial/audio.mp3',
        preview_url: '/tutorial/audio.mp3',
        material_duration: 10 * SEC,
        source_timerange: trangeSeconds(0, { duration: 3 }),
        target_timerange: { start: endUs, duration: 3 * SEC },
        speed: 1.0,
        volume: 0.8,
        change_pitch: false,
        effects: [],
        keyframes: [],
      };
    } else if (track.type === 'text') {
      newSeg = {
        id,
        type: 'text',
        label: 'New Caption',
        text: 'New Caption',
        target_timerange: { start: endUs, duration: 3 * SEC },
        font_key: '悠然体',
        style: defaultTextStyle({ size: 7.0, color: [1, 1, 1], align: 1 }),
        clip_settings: defaultClipSettings({ transform_y: -0.75 }),
        animations: [],
        keyframes: [],
      };
    } else if (track.type === 'sticker') {
      newSeg = {
        id,
        type: 'sticker',
        label: 'Sticker',
        resource_id: '7343931192204463401',
        target_timerange: { start: endUs, duration: 3 * SEC },
        clip_settings: defaultClipSettings(),
        keyframes: [],
      };
    } else if (track.type === 'effect') {
      const firstEff = METADATA.video_scene_effects[0];
      newSeg = {
        id,
        type: 'effect',
        label: firstEff?.name ?? 'Effect',
        effect_category: 'video_scene',
        effect_key: firstEff?.key ?? '',
        params: [],
        target_timerange: { start: endUs, duration: 3 * SEC },
        keyframes: [],
      };
    } else {
      const firstFlt = METADATA.filters[0];
      newSeg = {
        id,
        type: 'filter',
        label: firstFlt?.name ?? 'Filter',
        filter_key: firstFlt?.key ?? '',
        intensity: 70,
        target_timerange: { start: endUs, duration: 3 * SEC },
        keyframes: [],
      };
    }

    setProject((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) =>
        t.id === trackId ? { ...t, segments: [...t.segments, newSeg] } : t,
      ),
    }));
    setSelectedTrackId(trackId);
    setSelectedSegmentId(id);
  };

  const handleImportSrt = (opts: {
    trackName: string;
    srtContent: string;
    timeOffsetUs: number;
    fontSize: number;
    colorHex: string;
    transformY: number;
  }) => {
    const entries = parseSrt(opts.srtContent, opts.timeOffsetUs);
    if (entries.length === 0) return;

    const rgb = hexToRgbTuple(opts.colorHex);
    const segments: TextSegmentData[] = entries.map((entry, idx) => ({
      id: `srt-${Date.now()}-${idx}`,
      type: 'text',
      label: entry.text.slice(0, 22),
      text: entry.text,
      target_timerange: { start: entry.start, duration: entry.duration },
      style: defaultTextStyle({
        size: opts.fontSize,
        color: rgb,
        align: 1,
        auto_wrapping: true,
        max_line_width: 0.82,
      }),
      clip_settings: defaultClipSettings({ transform_y: opts.transformY }),
      animations: [],
      keyframes: [],
    }));

    const trackId = `track-srt-${Date.now()}`;
    const srtTrack: DraftTrack = {
      id: trackId,
      type: 'text',
      name: opts.trackName,
      relative_index: project.tracks.filter((t) => t.type === 'text').length,
      mute: false,
      segments,
    };

    setProject((prev) => ({
      ...prev,
      tracks: [srtTrack, ...prev.tracks],
    }));
    setSelectedTrackId(trackId);
    setSelectedSegmentId(segments[0].id);
    showToast(`Imported ${segments.length} subtitles into "${opts.trackName}"`);
  };

  const handleUploadLocalMedia = (files: FileList) => {
    Array.from(files).forEach((file) => {
      const objectUrl = URL.createObjectURL(file);
      const isAudio = file.type.startsWith('audio/');
      const isImage = file.type.startsWith('image/');

      if (isAudio) {
        const audio = document.createElement('audio');
        audio.preload = 'metadata';
        audio.onloadedmetadata = () => {
          const durUs = Math.max(SEC, Math.round((audio.duration || 5) * SEC));
          setProject((prev) => {
            let targetTrack = prev.tracks.find((t) => t.type === 'audio');
            const tracks = [...prev.tracks];
            if (!targetTrack) {
              targetTrack = {
                id: `track-audio-${Date.now()}`,
                type: 'audio',
                name: 'Audio',
                relative_index: 0,
                mute: false,
                segments: [],
              };
              tracks.push(targetTrack);
            }
            const endUs = targetTrack.segments.reduce(
              (m, s) => Math.max(m, timerangeEnd(s.target_timerange)),
              0,
            );
            const segId = `seg-audio-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
            const newSeg: DraftSegment = {
              id: segId,
              type: 'audio',
              label: file.name,
              material_name: file.name,
              material_path: file.name,
              preview_url: objectUrl,
              material_duration: durUs,
              source_timerange: { start: 0, duration: durUs },
              target_timerange: { start: endUs, duration: durUs },
              speed: 1.0,
              volume: 1.0,
              change_pitch: false,
              effects: [],
              keyframes: [],
            };
            return {
              ...prev,
              tracks: tracks.map((t) =>
                t.id === targetTrack!.id ? { ...t, segments: [...t.segments, newSeg] } : t,
              ),
            };
          });
          showToast(`Added audio "${file.name}"`);
        };
        audio.src = objectUrl;
      } else if (isImage) {
        const img = new Image();
        img.onload = () => {
          setProject((prev) => {
            let targetTrack = prev.tracks.find((t) => t.type === 'video');
            const tracks = [...prev.tracks];
            if (!targetTrack) {
              targetTrack = {
                id: `track-video-${Date.now()}`,
                type: 'video',
                name: 'Main Video',
                relative_index: 0,
                mute: false,
                segments: [],
              };
              tracks.unshift(targetTrack);
            }
            const endUs = targetTrack.segments.reduce(
              (m, s) => Math.max(m, timerangeEnd(s.target_timerange)),
              0,
            );
            const isGif = file.name.toLowerCase().endsWith('.gif');
            const newSeg: DraftSegment = {
              id: `seg-img-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              type: 'video',
              label: file.name,
              material_name: file.name,
              material_path: file.name,
              preview_url: objectUrl,
              material_type: isGif ? 'video' : 'photo',
              material_duration: isGif ? 3 * SEC : 10800 * SEC,
              width: img.naturalWidth || 1920,
              height: img.naturalHeight || 1080,
              source_timerange: { start: 0, duration: 3 * SEC },
              target_timerange: { start: endUs, duration: 3 * SEC },
              speed: 1.0,
              volume: 1.0,
              change_pitch: false,
              clip_settings: defaultClipSettings(),
              animations: [],
              effects: [],
              filters: [],
              keyframes: [],
            };
            return {
              ...prev,
              tracks: tracks.map((t) =>
                t.id === targetTrack!.id ? { ...t, segments: [...t.segments, newSeg] } : t,
              ),
            };
          });
          showToast(`Added image "${file.name}"`);
        };
        img.src = objectUrl;
      } else {
        const vid = document.createElement('video');
        vid.preload = 'metadata';
        vid.onloadedmetadata = () => {
          const durUs = Math.max(SEC, Math.round((vid.duration || 5) * SEC));
          setProject((prev) => {
            let targetTrack = prev.tracks.find((t) => t.type === 'video');
            const tracks = [...prev.tracks];
            if (!targetTrack) {
              targetTrack = {
                id: `track-video-${Date.now()}`,
                type: 'video',
                name: 'Main Video',
                relative_index: 0,
                mute: false,
                segments: [],
              };
              tracks.unshift(targetTrack);
            }
            const endUs = targetTrack.segments.reduce(
              (m, s) => Math.max(m, timerangeEnd(s.target_timerange)),
              0,
            );
            const newSeg: DraftSegment = {
              id: `seg-vid-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              type: 'video',
              label: file.name,
              material_name: file.name,
              material_path: file.name,
              preview_url: objectUrl,
              material_type: 'video',
              material_duration: durUs,
              width: vid.videoWidth || 1920,
              height: vid.videoHeight || 1080,
              source_timerange: { start: 0, duration: durUs },
              target_timerange: { start: endUs, duration: durUs },
              speed: 1.0,
              volume: 1.0,
              change_pitch: false,
              clip_settings: defaultClipSettings(),
              animations: [],
              effects: [],
              filters: [],
              keyframes: [],
            };
            return {
              ...prev,
              tracks: tracks.map((t) =>
                t.id === targetTrack!.id ? { ...t, segments: [...t.segments, newSeg] } : t,
              ),
            };
          });
          showToast(`Added video "${file.name}"`);
        };
        vid.src = objectUrl;
      }
    });
  };

  const handleApplyMetadata = (category: keyof MetadataCatalog, key: string) => {
    if (!selectedTrackId || !selectedSegmentId) return;
    handleUpdateSegment(selectedTrackId, selectedSegmentId, (seg) => {
      if (seg.type === 'video') {
        if (category === 'masks') {
          return {
            ...seg,
            mask: {
              mask_key: key,
              center_x: 0,
              center_y: 0,
              size: 0.5,
              rotation: 0,
              feather: 0,
              invert: false,
              round_corner: 0,
            },
          };
        }
        if (category === 'mix_modes') return { ...seg, mix_mode_key: key };
        if (category === 'transitions') return { ...seg, transition: { transition_key: key } };
        if (category === 'filters') {
          return { ...seg, filters: [{ id: `flt-${Date.now()}`, filter_key: key, intensity: 70 }] };
        }
        if (category === 'video_intros' || category === 'video_outros' || category === 'video_groups') {
          const slot =
            category === 'video_intros' ? 'in' : category === 'video_outros' ? 'out' : 'group';
          const rest = seg.animations.filter((a) => a.slot !== slot);
          return {
            ...seg,
            animations: [...rest, { id: `anim-${Date.now()}`, slot, animation_key: key }],
          };
        }
        if (category === 'video_scene_effects' || category === 'video_character_effects') {
          const effCat = category === 'video_character_effects' ? 'video_character' : 'video_scene';
          return {
            ...seg,
            effects: [
              ...seg.effects,
              { id: `eff-${Date.now()}`, category: effCat, effect_key: key, params: [] },
            ],
          };
        }
      }
      if (seg.type === 'text') {
        if (category === 'fonts') return { ...seg, font_key: key };
        if (category === 'text_intros' || category === 'text_outros' || category === 'text_loops') {
          const slot =
            category === 'text_intros' ? 'in' : category === 'text_outros' ? 'out' : 'loop';
          const rest = seg.animations.filter((a) => a.slot !== slot);
          return {
            ...seg,
            animations: [...rest, { id: `tanim-${Date.now()}`, slot, animation_key: key }],
          };
        }
      }
      if (seg.type === 'audio') {
        if (category === 'tone_effects' || category === 'audio_scene_effects') {
          const effCat = category === 'tone_effects' ? 'tone' : 'audio_scene';
          const rest = seg.effects.filter((e) => e.category !== effCat);
          return {
            ...seg,
            effects: [...rest, { id: `aeff-${Date.now()}`, category: effCat, effect_key: key, params: [] }],
          };
        }
      }
      if (seg.type === 'filter' && category === 'filters') {
        return { ...seg, filter_key: key, label: key };
      }
      if (
        seg.type === 'effect' &&
        (category === 'video_scene_effects' || category === 'video_character_effects')
      ) {
        return {
          ...seg,
          effect_category: category === 'video_character_effects' ? 'video_character' : 'video_scene',
          effect_key: key,
          label: key,
        };
      }
      return seg;
    });
    showToast(`Applied ${key} to selected segment`);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0B0D11] text-[#E6E9F0] overflow-hidden">
      {/* Top Bar — Strict 3-zone contract */}
      <header className="h-13 shrink-0 flex items-center justify-between gap-8 px-6 border-b border-[#1D222D] bg-[#0F131A]">
        <button
          type="button"
          onClick={() => setActiveView('timeline')}
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          pyCapCut
        </button>

        <nav className="flex items-center gap-6 text-sm font-medium">
          {(
            [
              { id: 'timeline', label: 'Timeline' },
              { id: 'template', label: 'Template Mode' },
              { id: 'metadata', label: 'Metadata' },
              { id: 'export', label: 'Export JSON' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeView === item.id
                  ? 'text-white border-[#00C4CC]'
                  : 'text-[#8D96A8] border-transparent hover:text-[#E6E9F0]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={() => {
              downloadDraftZip(project);
              showToast(`Exported ${project.name}.zip`);
            }}
            className="px-4 py-1.5 text-xs font-semibold rounded bg-[#00C4CC] text-[#061416] hover:bg-[#18D6DE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Export Draft
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-h-0 overflow-hidden">
        {activeView === 'timeline' && (
          <div className="h-full flex min-h-0 overflow-hidden">
            {/* Left Workspace: Preview (top) + Timeline (bottom) */}
            <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
              <div className="h-[48%] min-h-[260px]">
                <PreviewPlayer
                  project={project}
                  currentTimeUs={currentTimeUs}
                  durationUs={durationUs}
                  isPlaying={isPlaying}
                  onTogglePlay={() => setIsPlaying((p) => !p)}
                  onSeek={(us) => setCurrentTimeUs(Math.max(0, Math.min(durationUs, us)))}
                />
              </div>
              <div className="flex-1 min-h-[240px]">
                <TimelineEditor
                  project={project}
                  currentTimeUs={currentTimeUs}
                  durationUs={durationUs}
                  zoomPxPerSec={zoomPxPerSec}
                  selectedTrackId={selectedTrackId}
                  selectedSegmentId={selectedSegmentId}
                  onZoomChange={setZoomPxPerSec}
                  onSeek={(us) => setCurrentTimeUs(Math.max(0, us))}
                  onSelectSegment={(trackId, segId) => {
                    setSelectedTrackId(trackId);
                    setSelectedSegmentId(segId);
                  }}
                  onAddTrack={handleAddTrack}
                  onDeleteTrack={handleDeleteTrack}
                  onToggleTrackMute={handleToggleTrackMute}
                  onAddSegmentToTrack={handleAddSegmentToTrack}
                  onOpenSrtModal={() => setSrtModalOpen(true)}
                  onUploadLocalMedia={handleUploadLocalMedia}
                  onResetDemo={() => {
                    setIsPlaying(false);
                    setCurrentTimeUs(0);
                    setProject(createDemoProject());
                    setSelectedTrackId('track-video-1');
                    setSelectedSegmentId('seg-video-demo');
                    showToast('Reset to demo.py tutorial draft');
                  }}
                />
              </div>
            </div>

            {/* Right Inspector Column */}
            <aside className="w-80 shrink-0 h-full overflow-hidden">
              <SegmentInspector
                project={project}
                selectedTrack={selectedTrack}
                selectedSegment={selectedSegment}
                currentTimeUs={currentTimeUs}
                onUpdateProject={handleUpdateProject}
                onUpdateTrack={handleUpdateTrack}
                onUpdateSegment={handleUpdateSegment}
                onDeleteSegment={handleDeleteSegment}
              />
            </aside>
          </div>
        )}

        {activeView === 'template' && <TemplateModeView project={project} />}

        {activeView === 'metadata' && (
          <MetadataBrowserView
            selectedSegment={selectedSegment}
            onApplyMetadata={handleApplyMetadata}
          />
        )}

        {activeView === 'export' && <ExportCodeView project={project} />}
      </main>

      {/* SRT Import Modal */}
      <SrtImportModal
        isOpen={srtModalOpen}
        onClose={() => setSrtModalOpen(false)}
        onImport={handleImportSrt}
      />

      {/* Quiet Toast Feedback */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-3.5 py-2 rounded bg-[#161C28] border border-[#2B3548] text-xs text-[#E6E9F0] shadow-xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default App;
