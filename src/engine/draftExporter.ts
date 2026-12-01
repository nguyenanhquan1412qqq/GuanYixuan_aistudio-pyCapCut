import JSZip from 'jszip';
import draftContentTemplate from '../data/draft_content_template.json';
import draftMetaInfoTemplate from '../data/draft_meta_info.json';
import {
  METADATA,
  findAnimationMeta,
  findEffectMeta,
  findMaskMeta,
  findTransitionMeta,
} from './metadata';
import { SEC, timerangeEnd } from './timeUtil';
import {
  AudioSegmentData,
  DraftProject,
  DraftSegment,
  DraftTrack,
  EffectMetaItem,
  EffectSegmentData,
  FilterSegmentData,
  KeyframeItem,
  KeyframeProperty,
  StickerSegmentData,
  TextSegmentData,
  TrackType,
  VideoSegmentData,
} from './types';

function uuidHex(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '');
  }
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
}

function uuidUpper(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().toUpperCase();
  }
  const h = uuidHex().toUpperCase();
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const DEFAULT_RENDER_INDEX: Record<TrackType, number> = {
  video: 0,
  audio: 0,
  effect: 10000,
  filter: 11000,
  sticker: 14000,
  text: 15000,
};

function parseEffectParams(meta: EffectMetaItem, params?: (number | null)[]) {
  return meta.params.map((p, index) => {
    let val = p.default_value;
    if (params && index < params.length && params[index] !== null && params[index] !== undefined) {
      const inputV = Math.max(0, Math.min(100, params[index] as number));
      val = p.min_value + ((p.max_value - p.min_value) * inputV) / 100.0;
    }
    return {
      default_value: p.default_value,
      max_value: p.max_value,
      min_value: p.min_value,
      name: p.name,
      parameterIndex: index,
      portIndex: 0,
      value: val,
    };
  });
}

function exportKeyframes(keyframes: KeyframeItem[]): {
  commonKeyframes: any[];
  uniformScale: boolean;
} {
  let uniformScale = true;
  const groups = new Map<KeyframeProperty, KeyframeItem[]>();

  for (const kf of keyframes) {
    let prop = kf.property;
    if (prop === KeyframeProperty.scale_x || prop === KeyframeProperty.scale_y) {
      uniformScale = false;
    } else if (prop === KeyframeProperty.uniform_scale) {
      prop = KeyframeProperty.scale_x;
    }
    const list = groups.get(prop) ?? [];
    list.push(kf);
    groups.set(prop, list);
  }

  const commonKeyframes = Array.from(groups.entries()).map(([prop, list]) => ({
    id: uuidHex(),
    keyframe_list: [...list]
      .sort((a, b) => a.time_offset - b.time_offset)
      .map((kf) => ({
        curveType: 'Line',
        graphID: '',
        left_control: { x: 0.0, y: 0.0 },
        right_control: { x: 0.0, y: 0.0 },
        id: uuidHex(),
        time_offset: kf.time_offset,
        values: [kf.value],
      })),
    material_id: '',
    property_type: prop,
  }));

  return { commonKeyframes, uniformScale };
}

function baseSegmentJson(
  segmentId: string,
  materialId: string,
  seg: DraftSegment,
  renderIndex: number,
) {
  const { commonKeyframes, uniformScale } = exportKeyframes(seg.keyframes);
  return {
    base: {
      enable_adjust: true,
      enable_color_correct_adjust: false,
      enable_color_curves: true,
      enable_color_match_adjust: false,
      enable_color_wheels: true,
      enable_lut: true,
      enable_smart_color_adjust: false,
      last_nonzero_volume: 1.0,
      reverse: false,
      track_attribute: 0,
      track_render_index: 0,
      render_index: renderIndex,
      visible: true,
      id: segmentId,
      material_id: materialId,
      target_timerange: {
        start: seg.target_timerange.start,
        duration: seg.target_timerange.duration,
      },
      common_keyframes: commonKeyframes,
      keyframe_refs: [],
    },
    uniformScale,
  };
}

function clipSettingsJson(clip: VideoSegmentData['clip_settings']) {
  return {
    alpha: clip.alpha,
    flip: { horizontal: clip.flip_horizontal, vertical: clip.flip_vertical },
    rotation: clip.rotation,
    scale: { x: clip.scale_x, y: clip.scale_y },
    transform: { x: clip.transform_x, y: clip.transform_y },
  };
}

export function getProjectDuration(project: DraftProject): number {
  let maxEnd = 0;
  for (const track of project.tracks) {
    for (const seg of track.segments) {
      const end = timerangeEnd(seg.target_timerange);
      if (end > maxEnd) maxEnd = end;
    }
  }
  return maxEnd;
}

/**
 * Generates an authentic CapCut draft_content.json object matching pycapcut's ScriptFile.dumps().
 */
export function exportDraftContent(project: DraftProject): Record<string, any> {
  const content: Record<string, any> = JSON.parse(JSON.stringify(draftContentTemplate));
  const duration = getProjectDuration(project);

  content.id = uuidUpper();
  content.fps = project.fps;
  content.duration = duration;
  content.config = {
    ...(content.config || {}),
    maintrack_adsorb: project.maintrack_adsorb,
  };
  content.canvas_config = {
    width: project.width,
    height: project.height,
    ratio: 'original',
  };

  const materials: Record<string, any[]> = {
    ai_translates: [],
    audio_balances: [],
    audio_effects: [],
    audio_fades: [],
    audio_track_indexes: [],
    audios: [],
    beats: [],
    canvases: [],
    chromas: [],
    common_mask: [],
    color_curves: [],
    digital_humans: [],
    drafts: [],
    effects: [],
    flowers: [],
    green_screens: [],
    handwrites: [],
    hsl: [],
    images: [],
    log_color_wheels: [],
    loudnesses: [],
    manual_deformations: [],
    masks: [],
    material_animations: [],
    material_colors: [],
    multi_language_refs: [],
    placeholders: [],
    plugin_effects: [],
    primary_color_wheels: [],
    realtime_denoises: [],
    shapes: [],
    smart_crops: [],
    smart_relights: [],
    sound_channel_mappings: [],
    speeds: [],
    stickers: [],
    tail_leaders: [],
    text_templates: [],
    texts: [],
    time_marks: [],
    transitions: [],
    video_effects: [],
    video_trackings: [],
    videos: [],
    vocal_beautifys: [],
    vocal_separations: [],
  };

  const sortedTracks = [...project.tracks].sort((a, b) => {
    const ra = DEFAULT_RENDER_INDEX[a.type] + a.relative_index;
    const rb = DEFAULT_RENDER_INDEX[b.type] + b.relative_index;
    return ra - rb;
  });

  const exportedTracks = sortedTracks.map((track: DraftTrack) => {
    const renderIndex = DEFAULT_RENDER_INDEX[track.type] + track.relative_index;
    const sortedSegs = [...track.segments].sort(
      (a, b) => a.target_timerange.start - b.target_timerange.start,
    );

    const segmentExports = sortedSegs.map((seg) => {
      const segmentId = uuidHex();

      if (seg.type === 'video') {
        const vSeg = seg as VideoSegmentData;
        const materialId = uuidHex();
        const speedId = uuidHex();
        const extraRefs: string[] = [speedId];

        materials.videos.push({
          audio_fade: null,
          category_id: '',
          category_name: 'local',
          check_flag: 63487,
          crop: {
            upper_left_x: 0.0,
            upper_left_y: 0.0,
            upper_right_x: 1.0,
            upper_right_y: 0.0,
            lower_left_x: 0.0,
            lower_left_y: 1.0,
            lower_right_x: 1.0,
            lower_right_y: 1.0,
          },
          crop_ratio: 'free',
          crop_scale: 1.0,
          duration: vSeg.material_duration,
          height: vSeg.height,
          id: materialId,
          local_material_id: '',
          material_id: materialId,
          material_name: vSeg.material_name,
          media_path: '',
          path: vSeg.material_path,
          type: vSeg.material_type,
          width: vSeg.width,
        });

        materials.speeds.push({
          curve_speed: null,
          id: speedId,
          mode: 0,
          speed: vSeg.speed,
          type: 'speed',
        });

        if (vSeg.fade && (vSeg.fade.in_duration > 0 || vSeg.fade.out_duration > 0)) {
          const fadeId = uuidHex();
          materials.audio_fades.push({
            id: fadeId,
            fade_in_duration: vSeg.fade.in_duration,
            fade_out_duration: vSeg.fade.out_duration,
            fade_type: 0,
            type: 'audio_fade',
          });
          extraRefs.push(fadeId);
        }

        if (vSeg.animations.length > 0) {
          const animGroupId = uuidHex();
          const animItems = vSeg.animations
            .map((a) => {
              const list =
                a.slot === 'in'
                  ? METADATA.video_intros
                  : a.slot === 'out'
                    ? METADATA.video_outros
                    : METADATA.video_groups;
              const meta = findAnimationMeta(list, a.animation_key);
              if (!meta) return null;
              const dur = Math.min(a.duration ?? meta.duration, vSeg.target_timerange.duration);
              const start =
                a.slot === 'out' ? Math.max(0, vSeg.target_timerange.duration - dur) : 0;
              return {
                anim_adjust_params: null,
                platform: 'all',
                panel: 'video',
                material_type: 'video',
                name: meta.name,
                id: meta.effect_id,
                type: a.slot,
                resource_id: meta.resource_id,
                start,
                duration: dur,
              };
            })
            .filter(Boolean);

          if (animItems.length > 0) {
            materials.material_animations.push({
              id: animGroupId,
              type: 'sticker_animation',
              multi_language_current: 'none',
              animations: animItems,
            });
            extraRefs.push(animGroupId);
          }
        }

        for (const eff of vSeg.effects) {
          const list =
            eff.category === 'video_character'
              ? METADATA.video_character_effects
              : METADATA.video_scene_effects;
          const meta = findEffectMeta(list, eff.effect_key);
          if (!meta) continue;
          const effId = uuidHex();
          materials.video_effects.push({
            adjust_params: parseEffectParams(meta, eff.params),
            apply_target_type: 0,
            apply_time_range: null,
            category_id: '',
            category_name: '',
            common_keyframes: [],
            disable_effect_faces: [],
            effect_id: meta.effect_id,
            formula_id: '',
            id: effId,
            name: meta.name,
            platform: 'all',
            render_index: 11000,
            resource_id: meta.resource_id,
            source_platform: 0,
            time_range: null,
            track_render_index: 0,
            type: eff.category === 'video_character' ? 'face_effect' : 'video_effect',
            value: 1.0,
            version: '',
          });
          extraRefs.push(effId);
        }

        for (const flt of vSeg.filters) {
          const meta = findEffectMeta(METADATA.filters, flt.filter_key);
          if (!meta) continue;
          const fltId = uuidHex();
          materials.effects.push({
            adjust_params: [],
            algorithm_artifact_path: '',
            apply_target_type: 0,
            bloom_params: null,
            category_id: '',
            category_name: '',
            color_match_info: {
              source_feature_path: '',
              target_feature_path: '',
              target_image_path: '',
            },
            effect_id: meta.effect_id,
            enable_skin_tone_correction: false,
            exclusion_group: [],
            face_adjust_params: [],
            formula_id: '',
            id: fltId,
            intensity_key: '',
            multi_language_current: '',
            name: meta.name,
            panel_id: '',
            platform: 'all',
            resource_id: meta.resource_id,
            source_platform: 1,
            sub_type: 'none',
            time_range: null,
            type: 'filter',
            value: flt.intensity / 100.0,
            version: '',
          });
          extraRefs.push(fltId);
        }

        if (vSeg.mix_mode_key) {
          const meta = findEffectMeta(METADATA.mix_modes, vSeg.mix_mode_key);
          if (meta) {
            const mixId = uuidHex();
            materials.effects.push({
              type: 'mix_mode',
              name: meta.name,
              effect_id: meta.effect_id,
              resource_id: meta.resource_id,
              value: 1.0,
              apply_target_type: 0,
              platform: 'all',
              source_platform: 0,
              category_id: '',
              category_name: '',
              sub_type: 'none',
              time_range: null,
              id: mixId,
            });
            extraRefs.push(mixId);
          }
        }

        if (vSeg.mask) {
          const maskMeta = findMaskMeta(vSeg.mask.mask_key);
          if (maskMeta) {
            const maskId = uuidHex();
            const matW = vSeg.width || 1920;
            const matH = vSeg.height || 1080;
            const cx = vSeg.mask.center_x / (matW / 2);
            const cy = vSeg.mask.center_y / (matH / 2);
            const h = vSeg.mask.size;
            const w =
              maskMeta.name === '矩形' && vSeg.mask.rect_width !== undefined
                ? vSeg.mask.rect_width
                : (h * matH * maskMeta.default_aspect_ratio) / matW;
            const ratio =
              maskMeta.name === '矩形' && vSeg.mask.rect_width !== undefined
                ? (w * matW) / (h * matH)
                : maskMeta.default_aspect_ratio;

            const baseMask = {
              config: {
                aspectRatio: ratio,
                centerX: cx,
                centerY: cy,
                feather: vSeg.mask.feather / 100.0,
                height: h,
                invert: vSeg.mask.invert,
                rotation: vSeg.mask.rotation,
                roundCorner: vSeg.mask.round_corner / 100.0,
                width: w,
              },
              id: maskId,
              name: maskMeta.name,
              platform: 'all',
              position_info: '',
              resource_type: maskMeta.resource_type,
              resource_id: maskMeta.resource_id,
              type: 'mask',
            };
            materials.masks.push(baseMask);
            materials.common_mask.push({
              ...baseMask,
              config: { ...baseMask.config, expansion: 0.0 },
              category: 'video',
              category_id: 'jichu',
              category_name: '基础',
              is_old_version: false,
              loader_work_space: '',
              panel: '',
              source_platform: 0,
              track_segment: '',
              text_config: {
                align_type: 15,
                bold_width: 0.0,
                char_spacing: 0.0,
                content: '',
                font_name: '',
                font_path: '',
                font_resource_id: '',
                font_size: 15.0,
                has_underline: false,
                italic_degree: 0,
                line_gap: 0.0,
                scale: 1.0,
              },
            });
            extraRefs.push(maskId);
          }
        }

        if (vSeg.chroma) {
          const chromaId = uuidUpper();
          materials.chromas.push({
            color: vSeg.chroma.color.toLowerCase(),
            edge_smooth_value: vSeg.chroma.edge_smooth / 100.0,
            id: chromaId,
            intensity_value: vSeg.chroma.intensity / 100.0,
            shadow_value: vSeg.chroma.shadow / 100.0,
            should_transfer_color: true,
            spill_value: vSeg.chroma.spill / 100.0,
            type: 'chroma',
            version: 'v2',
          });
          extraRefs.push(chromaId);
        }

        if (vSeg.background_filling) {
          const bgId = uuidHex();
          materials.canvases.push({
            id: bgId,
            type: vSeg.background_filling.fill_type === 'blur' ? 'canvas_blur' : 'canvas_color',
            blur: vSeg.background_filling.fill_type === 'blur' ? vSeg.background_filling.blur : 0.0,
            color: vSeg.background_filling.color,
            source_platform: 0,
          });
          extraRefs.push(bgId);
        }

        if (vSeg.transition) {
          const transMeta = findTransitionMeta(vSeg.transition.transition_key);
          if (transMeta) {
            const transId = uuidHex();
            materials.transitions.push({
              category_id: '',
              category_name: '',
              duration: vSeg.transition.duration ?? transMeta.default_duration,
              effect_id: transMeta.effect_id,
              id: transId,
              is_overlap: transMeta.is_overlap,
              name: transMeta.name,
              platform: 'all',
              resource_id: transMeta.resource_id,
              type: 'transition',
            });
            extraRefs.push(transId);
          }
        }

        const { base, uniformScale } = baseSegmentJson(segmentId, materialId, vSeg, renderIndex);
        return {
          ...base,
          source_timerange: {
            start: vSeg.source_timerange.start,
            duration: vSeg.source_timerange.duration,
          },
          speed: vSeg.speed,
          volume: vSeg.volume,
          is_tone_modify: vSeg.change_pitch,
          extra_material_refs: extraRefs,
          clip: clipSettingsJson(vSeg.clip_settings),
          uniform_scale: { on: uniformScale, value: 1.0 },
          hdr_settings: { intensity: 1.0, mode: 1, nits: 1000 },
        };
      }

      if (seg.type === 'audio') {
        const aSeg = seg as AudioSegmentData;
        const materialId = uuidHex();
        const speedId = uuidHex();
        const extraRefs: string[] = [speedId];

        materials.audios.push({
          app_id: 0,
          category_id: '',
          category_name: 'local',
          check_flag: 3,
          copyright_limit_type: 'none',
          duration: aSeg.material_duration,
          effect_id: '',
          formula_id: '',
          id: materialId,
          local_material_id: materialId,
          music_id: materialId,
          name: aSeg.material_name,
          path: aSeg.material_path,
          source_platform: 0,
          type: 'extract_music',
          wave_points: [],
        });

        materials.speeds.push({
          curve_speed: null,
          id: speedId,
          mode: 0,
          speed: aSeg.speed,
          type: 'speed',
        });

        if (aSeg.fade && (aSeg.fade.in_duration > 0 || aSeg.fade.out_duration > 0)) {
          const fadeId = uuidHex();
          materials.audio_fades.push({
            id: fadeId,
            fade_in_duration: aSeg.fade.in_duration,
            fade_out_duration: aSeg.fade.out_duration,
            fade_type: 0,
            type: 'audio_fade',
          });
          extraRefs.push(fadeId);
        }

        for (const eff of aSeg.effects) {
          const isTone = eff.category === 'tone';
          const list = isTone ? METADATA.tone_effects : METADATA.audio_scene_effects;
          const meta = findEffectMeta(list, eff.effect_key);
          if (!meta) continue;
          const effId = uuidHex();
          const item: Record<string, any> = {
            audio_adjust_params: parseEffectParams(meta, eff.params),
            id: effId,
            name: meta.name,
            resource_id: meta.resource_id,
            type: 'audio_effect',
          };
          if (!isTone) {
            Object.assign(item, {
              category_id: 'sound_effect',
              category_name: '场景音',
              is_ugc: false,
              production_path: '',
              speaker_id: '',
              sub_type: 1,
              time_range: { duration: 0, start: 0 },
            });
          }
          materials.audio_effects.push(item);
          extraRefs.push(effId);
        }

        const { base } = baseSegmentJson(segmentId, materialId, aSeg, renderIndex);
        return {
          ...base,
          source_timerange: {
            start: aSeg.source_timerange.start,
            duration: aSeg.source_timerange.duration,
          },
          speed: aSeg.speed,
          volume: aSeg.volume,
          is_tone_modify: aSeg.change_pitch,
          extra_material_refs: extraRefs,
          clip: null,
          hdr_settings: null,
        };
      }

      if (seg.type === 'text') {
        const tSeg = seg as TextSegmentData;
        const materialId = uuidHex();
        const speedId = uuidHex();
        const extraRefs: string[] = [speedId];

        materials.speeds.push({
          curve_speed: null,
          id: speedId,
          mode: 0,
          speed: 1.0,
          type: 'speed',
        });

        let checkFlag = 7;
        if (tSeg.border?.enabled) checkFlag |= 8;
        if (tSeg.background?.enabled) checkFlag |= 16;
        if (tSeg.shadow?.enabled) checkFlag |= 32;

        const fontMeta = findEffectMeta(METADATA.fonts, tSeg.font_key);
        const styleEntry: Record<string, any> = {
          fill: {
            alpha: 1.0,
            content: {
              render_type: 'solid',
              solid: {
                alpha: 1.0,
                color: [...tSeg.style.color],
              },
            },
          },
          range: [0, tSeg.text.length],
          size: tSeg.style.size,
          bold: tSeg.style.bold,
          italic: tSeg.style.italic,
          underline: tSeg.style.underline,
          strokes: tSeg.border?.enabled
            ? [
                {
                  content: {
                    solid: {
                      alpha: tSeg.border.alpha,
                      color: [...tSeg.border.color],
                    },
                  },
                  width: (tSeg.border.width / 100.0) * 0.2,
                },
              ]
            : [],
        };

        if (fontMeta) {
          styleEntry.font = {
            id: fontMeta.resource_id,
            path: 'D:',
          };
        }

        if (tSeg.fancy_effect_id) {
          const effGlobalId = uuidHex();
          styleEntry.effectStyle = {
            id: tSeg.fancy_effect_id,
            path: 'C:',
          };
          materials.effects.push({
            apply_target_type: 0,
            effect_id: tSeg.fancy_effect_id,
            id: effGlobalId,
            resource_id: tSeg.fancy_effect_id,
            type: 'text_effect',
            value: 1.0,
            source_platform: 1,
          });
          extraRefs.push(effGlobalId);
        }

        if (tSeg.bubble?.effect_id && tSeg.bubble?.resource_id) {
          const bubbleGlobalId = uuidHex();
          materials.effects.push({
            apply_target_type: 0,
            effect_id: tSeg.bubble.effect_id,
            id: bubbleGlobalId,
            resource_id: tSeg.bubble.resource_id,
            type: 'text_shape',
            value: 1.0,
          });
          extraRefs.push(bubbleGlobalId);
        }

        if (tSeg.shadow?.enabled) {
          styleEntry.shadows = [
            {
              diffuse: tSeg.shadow.diffuse / 100.0 / 6,
              alpha: tSeg.shadow.alpha,
              distance: tSeg.shadow.distance,
              content: {
                solid: {
                  color: [...tSeg.shadow.color],
                },
              },
              angle: tSeg.shadow.angle,
            },
          ];
        }

        const textMaterial: Record<string, any> = {
          id: materialId,
          content: JSON.stringify({ styles: [styleEntry], text: tSeg.text }),
          typesetting: tSeg.style.vertical ? 1 : 0,
          alignment: tSeg.style.align,
          letter_spacing: tSeg.style.letter_spacing * 0.05,
          line_spacing: 0.02 + tSeg.style.line_spacing * 0.05,
          line_feed: 1,
          line_max_width: tSeg.style.max_line_width,
          force_apply_line_max_width: false,
          check_flag: checkFlag,
          type: tSeg.style.auto_wrapping ? 'subtitle' : 'text',
          global_alpha: tSeg.style.alpha,
        };

        if (tSeg.background?.enabled) {
          Object.assign(textMaterial, {
            background_style: tSeg.background.style,
            background_color: tSeg.background.color,
            background_alpha: tSeg.background.alpha,
            background_round_radius: tSeg.background.round_radius,
            background_height: tSeg.background.height,
            background_width: tSeg.background.width,
            background_horizontal_offset: tSeg.background.horizontal_offset * 2 - 1,
            background_vertical_offset: tSeg.background.vertical_offset * 2 - 1,
          });
        }

        materials.texts.push(textMaterial);

        if (tSeg.animations.length > 0) {
          const animGroupId = uuidHex();
          let introDur = 0;
          let outroDur = 0;
          const nonLoopAnims = tSeg.animations.filter((a) => a.slot !== 'loop');
          const loopAnims = tSeg.animations.filter((a) => a.slot === 'loop');
          const animItems: any[] = [];

          for (const a of nonLoopAnims) {
            const list = a.slot === 'in' ? METADATA.text_intros : METADATA.text_outros;
            const meta = findAnimationMeta(list, a.animation_key);
            if (!meta) continue;
            const dur = Math.min(a.duration ?? meta.duration, tSeg.target_timerange.duration);
            const start = a.slot === 'out' ? Math.max(0, tSeg.target_timerange.duration - dur) : 0;
            if (a.slot === 'in') introDur = dur;
            if (a.slot === 'out') outroDur = dur;
            animItems.push({
              anim_adjust_params: null,
              platform: 'all',
              panel: '',
              material_type: 'sticker',
              name: meta.name,
              id: meta.effect_id,
              type: a.slot,
              resource_id: meta.resource_id,
              start,
              duration: dur,
            });
          }

          for (const a of loopAnims) {
            const meta = findAnimationMeta(METADATA.text_loops, a.animation_key);
            if (!meta) continue;
            const start = introDur;
            const dur = Math.max(0, tSeg.target_timerange.duration - introDur - outroDur);
            animItems.push({
              anim_adjust_params: null,
              platform: 'all',
              panel: '',
              material_type: 'sticker',
              name: meta.name,
              id: meta.effect_id,
              type: 'loop',
              resource_id: meta.resource_id,
              start,
              duration: dur,
            });
          }

          if (animItems.length > 0) {
            materials.material_animations.push({
              id: animGroupId,
              type: 'sticker_animation',
              multi_language_current: 'none',
              animations: animItems,
            });
            extraRefs.push(animGroupId);
          }
        }

        const { base, uniformScale } = baseSegmentJson(segmentId, materialId, tSeg, renderIndex);
        return {
          ...base,
          source_timerange: null,
          speed: 1.0,
          volume: 1.0,
          extra_material_refs: extraRefs,
          clip: clipSettingsJson(tSeg.clip_settings),
          uniform_scale: { on: uniformScale, value: 1.0 },
        };
      }

      if (seg.type === 'sticker') {
        const sSeg = seg as StickerSegmentData;
        const materialId = uuidHex();
        const speedId = uuidHex();

        materials.speeds.push({
          curve_speed: null,
          id: speedId,
          mode: 0,
          speed: 1.0,
          type: 'speed',
        });

        materials.stickers.push({
          id: materialId,
          resource_id: sSeg.resource_id,
          sticker_id: sSeg.resource_id,
          source_platform: 1,
          type: 'sticker',
        });

        const { base, uniformScale } = baseSegmentJson(segmentId, materialId, sSeg, renderIndex);
        return {
          ...base,
          source_timerange: null,
          speed: 1.0,
          volume: 1.0,
          extra_material_refs: [speedId],
          clip: clipSettingsJson(sSeg.clip_settings),
          uniform_scale: { on: uniformScale, value: 1.0 },
        };
      }

      if (seg.type === 'effect') {
        const eSeg = seg as EffectSegmentData;
        const list =
          eSeg.effect_category === 'video_character'
            ? METADATA.video_character_effects
            : METADATA.video_scene_effects;
        const meta = findEffectMeta(list, eSeg.effect_key);
        const effId = uuidHex();
        if (meta) {
          materials.video_effects.push({
            adjust_params: parseEffectParams(meta, eSeg.params),
            apply_target_type: 2,
            apply_time_range: null,
            category_id: '',
            category_name: '',
            common_keyframes: [],
            disable_effect_faces: [],
            effect_id: meta.effect_id,
            formula_id: '',
            id: effId,
            name: meta.name,
            platform: 'all',
            render_index: renderIndex,
            resource_id: meta.resource_id,
            source_platform: 0,
            time_range: null,
            track_render_index: 0,
            type: eSeg.effect_category === 'video_character' ? 'face_effect' : 'video_effect',
            value: 1.0,
            version: '',
          });
        }
        const { base } = baseSegmentJson(segmentId, effId, eSeg, renderIndex);
        return base;
      }

      // Filter segment
      const fSeg = seg as FilterSegmentData;
      const meta = findEffectMeta(METADATA.filters, fSeg.filter_key);
      const fltId = uuidHex();
      if (meta) {
        materials.effects.push({
          adjust_params: [],
          algorithm_artifact_path: '',
          apply_target_type: 2,
          bloom_params: null,
          category_id: '',
          category_name: '',
          color_match_info: {
            source_feature_path: '',
            target_feature_path: '',
            target_image_path: '',
          },
          effect_id: meta.effect_id,
          enable_skin_tone_correction: false,
          exclusion_group: [],
          face_adjust_params: [],
          formula_id: '',
          id: fltId,
          intensity_key: '',
          multi_language_current: '',
          name: meta.name,
          panel_id: '',
          platform: 'all',
          resource_id: meta.resource_id,
          source_platform: 1,
          sub_type: 'none',
          time_range: null,
          type: 'filter',
          value: fSeg.intensity / 100.0,
          version: '',
        });
      }
      const { base } = baseSegmentJson(segmentId, fltId, fSeg, renderIndex);
      return base;
    });

    return {
      attribute: track.mute ? 1 : 0,
      flag: 0,
      id: uuidHex(),
      is_default_name: track.name.trim().length === 0,
      name: track.name,
      segments: segmentExports,
      type: track.type,
    };
  });

  content.materials = materials;
  content.tracks = exportedTracks;
  return content;
}

export function exportDraftMetaInfo(project: DraftProject): Record<string, any> {
  const meta: Record<string, any> = JSON.parse(JSON.stringify(draftMetaInfoTemplate));
  const nowUs = Date.now() * 1000;
  meta.draft_id = uuidUpper();
  meta.draft_name = project.name || 'pycapcut_draft';
  meta.tm_duration = getProjectDuration(project);
  meta.tm_draft_create = nowUs;
  meta.tm_draft_modified = nowUs;
  return meta;
}

export async function downloadDraftZip(project: DraftProject): Promise<void> {
  const zip = new JSZip();
  const folderName = (project.name || 'pycapcut_draft').replace(/[^a-zA-Z0-9_\-\u4e00-\u9fa5]/g, '_');
  const folder = zip.folder(folderName);
  if (!folder) return;

  const contentJson = JSON.stringify(exportDraftContent(project), null, 4);
  const metaJson = JSON.stringify(exportDraftMetaInfo(project), null, 4);

  folder.file('draft_content.json', contentJson);
  folder.file('draft_meta_info.json', metaJson);

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${folderName}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadJsonFile(filename: string, obj: Record<string, any>): void {
  const blob = new Blob([JSON.stringify(obj, null, 4)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Generates equivalent pycapcut Python script reproducing the current studio project.
 */
export function generatePythonScript(project: DraftProject): string {
  const lines: string[] = [
    'import pycapcut as cc',
    'from pycapcut import trange, trange_seconds, tim, ClipSettings, KeyframeProperty, TextStyle',
    '',
    'draft_folder = cc.DraftFolder(r"<your CapCut Drafts folder>")',
    `script = draft_folder.create_draft(${JSON.stringify(project.name)}, ${project.width}, ${project.height}, fps=${project.fps}, maintrack_adsorb=${project.maintrack_adsorb ? 'True' : 'False'}, allow_replace=True)`,
    '',
    '# Add tracks',
  ];

  for (const track of project.tracks) {
    const args = [`cc.TrackType.${track.type}`];
    if (track.name) args.push(`track_name=${JSON.stringify(track.name)}`);
    if (track.relative_index !== 0) args.push(`relative_index=${track.relative_index}`);
    if (track.mute) args.push('mute=True');
    lines.push(`script.add_track(${args.join(', ')})`);
  }

  lines.push('');

  let segIdx = 0;
  for (const track of project.tracks) {
    for (const seg of track.segments) {
      segIdx += 1;
      const varName = `${seg.type}_seg_${segIdx}`;
      const startSec = (seg.target_timerange.start / SEC).toFixed(3).replace(/\.?0+$/, '') || '0';
      const durSec = (seg.target_timerange.duration / SEC).toFixed(3).replace(/\.?0+$/, '') || '0';
      const trExpr = `trange_seconds(${startSec}, duration=${durSec})`;
      const trackArg = track.name ? `, ${JSON.stringify(track.name)}` : '';

      if (seg.type === 'video') {
        const extra: string[] = [];
        if (seg.speed !== 1.0) extra.push(`speed=${seg.speed}`);
        if (seg.volume !== 1.0) extra.push(`volume=${seg.volume}`);
        if (seg.change_pitch) extra.push('change_pitch=True');
        const c = seg.clip_settings;
        if (
          c.alpha !== 1 ||
          c.rotation !== 0 ||
          c.scale_x !== 1 ||
          c.scale_y !== 1 ||
          c.transform_x !== 0 ||
          c.transform_y !== 0 ||
          c.flip_horizontal ||
          c.flip_vertical
        ) {
          extra.push(
            `clip_settings=ClipSettings(alpha=${c.alpha}, rotation=${c.rotation}, scale_x=${c.scale_x}, scale_y=${c.scale_y}, transform_x=${c.transform_x}, transform_y=${c.transform_y}, flip_horizontal=${c.flip_horizontal ? 'True' : 'False'}, flip_vertical=${c.flip_vertical ? 'True' : 'False'})`,
          );
        }
        lines.push(
          `${varName} = cc.VideoSegment(${JSON.stringify(seg.material_path)}, ${trExpr}${extra.length ? ', ' + extra.join(', ') : ''})`,
        );
        if (seg.fade && (seg.fade.in_duration > 0 || seg.fade.out_duration > 0)) {
          lines.push(
            `${varName}.add_fade("${(seg.fade.in_duration / SEC).toFixed(2)}s", "${(seg.fade.out_duration / SEC).toFixed(2)}s")`,
          );
        }
        for (const a of seg.animations) {
          const enumName =
            a.slot === 'in' ? 'IntroType' : a.slot === 'out' ? 'OutroType' : 'GroupAnimationType';
          lines.push(
            `${varName}.add_animation(cc.${enumName}.${a.animation_key}${a.duration ? `, duration=${a.duration}` : ''})`,
          );
        }
        if (seg.transition) {
          lines.push(
            `${varName}.add_transition(cc.TransitionType.${seg.transition.transition_key}${seg.transition.duration ? `, duration=${seg.transition.duration}` : ''})`,
          );
        }
        if (seg.mix_mode_key) {
          lines.push(`${varName}.set_mix_mode(cc.MixModeType.${seg.mix_mode_key})`);
        }
        if (seg.mask) {
          lines.push(
            `${varName}.add_mask(cc.MaskType.${seg.mask.mask_key}, center_x=${seg.mask.center_x}, center_y=${seg.mask.center_y}, size=${seg.mask.size}, rotation=${seg.mask.rotation}, feather=${seg.mask.feather}, invert=${seg.mask.invert ? 'True' : 'False'})`,
          );
        }
        if (seg.chroma) {
          lines.push(
            `${varName}.add_chroma(${JSON.stringify(seg.chroma.color)}, intensity=${seg.chroma.intensity}, shadow=${seg.chroma.shadow}, edge_smooth=${seg.chroma.edge_smooth}, spill=${seg.chroma.spill})`,
          );
        }
        if (seg.background_filling) {
          lines.push(
            `${varName}.add_background_filling(${JSON.stringify(seg.background_filling.fill_type)}, blur=${seg.background_filling.blur}, color=${JSON.stringify(seg.background_filling.color)})`,
          );
        }
        for (const flt of seg.filters) {
          lines.push(`${varName}.add_filter(cc.FilterType.${flt.filter_key}, ${flt.intensity})`);
        }
        for (const eff of seg.effects) {
          const enumName =
            eff.category === 'video_character' ? 'VideoCharacterEffectType' : 'VideoSceneEffectType';
          lines.push(
            `${varName}.add_effect(cc.${enumName}.${eff.effect_key}, ${JSON.stringify(eff.params).replace(/null/g, 'None')})`,
          );
        }
        for (const kf of seg.keyframes) {
          const propKey = Object.entries(KeyframeProperty).find(([, v]) => v === kf.property)?.[0] ?? 'position_x';
          lines.push(`${varName}.add_keyframe(KeyframeProperty.${propKey}, ${kf.time_offset}, ${kf.value})`);
        }
        lines.push(`script.add_segment(${varName}${trackArg})`);
      } else if (seg.type === 'audio') {
        const extra: string[] = [];
        if (seg.speed !== 1.0) extra.push(`speed=${seg.speed}`);
        if (seg.volume !== 1.0) extra.push(`volume=${seg.volume}`);
        if (seg.change_pitch) extra.push('change_pitch=True');
        lines.push(
          `${varName} = cc.AudioSegment(${JSON.stringify(seg.material_path)}, ${trExpr}${extra.length ? ', ' + extra.join(', ') : ''})`,
        );
        if (seg.fade && (seg.fade.in_duration > 0 || seg.fade.out_duration > 0)) {
          lines.push(
            `${varName}.add_fade("${(seg.fade.in_duration / SEC).toFixed(2)}s", "${(seg.fade.out_duration / SEC).toFixed(2)}s")`,
          );
        }
        for (const eff of seg.effects) {
          const enumName = eff.category === 'tone' ? 'ToneEffectType' : 'AudioSceneEffectType';
          lines.push(
            `${varName}.add_effect(cc.${enumName}.${eff.effect_key}, ${JSON.stringify(eff.params).replace(/null/g, 'None')})`,
          );
        }
        for (const kf of seg.keyframes) {
          lines.push(`${varName}.add_keyframe(${kf.time_offset}, ${kf.value})`);
        }
        lines.push(`script.add_segment(${varName}${trackArg})`);
      } else if (seg.type === 'text') {
        const s = seg.style;
        const c = seg.clip_settings;
        const fontArg = seg.font_key ? `, font=cc.FontType.${seg.font_key}` : '';
        lines.push(
          `${varName} = cc.TextSegment(${JSON.stringify(seg.text)}, ${trExpr}${fontArg}, style=TextStyle(size=${s.size}, color=(${s.color.join(', ')}), alpha=${s.alpha}, align=${s.align}, bold=${s.bold ? 'True' : 'False'}, italic=${s.italic ? 'True' : 'False'}, underline=${s.underline ? 'True' : 'False'}, auto_wrapping=${s.auto_wrapping ? 'True' : 'False'}), clip_settings=ClipSettings(transform_x=${c.transform_x}, transform_y=${c.transform_y}, scale_x=${c.scale_x}, scale_y=${c.scale_y}, rotation=${c.rotation}, alpha=${c.alpha}))`,
        );
        for (const a of seg.animations) {
          const enumName =
            a.slot === 'in' ? 'TextIntro' : a.slot === 'out' ? 'TextOutro' : 'TextLoopAnim';
          lines.push(
            `${varName}.add_animation(cc.${enumName}.${a.animation_key}${a.duration ? `, duration=${a.duration}` : ''})`,
          );
        }
        if (seg.bubble?.effect_id && seg.bubble?.resource_id) {
          lines.push(
            `${varName}.add_bubble(${JSON.stringify(seg.bubble.effect_id)}, ${JSON.stringify(seg.bubble.resource_id)})`,
          );
        }
        if (seg.fancy_effect_id) {
          lines.push(`${varName}.add_effect(${JSON.stringify(seg.fancy_effect_id)})`);
        }
        lines.push(`script.add_segment(${varName}${trackArg})`);
      } else if (seg.type === 'sticker') {
        lines.push(
          `${varName} = cc.StickerSegment(${JSON.stringify(seg.resource_id)}, ${trExpr})`,
        );
        lines.push(`script.add_segment(${varName}${trackArg})`);
      } else if (seg.type === 'effect') {
        const enumName =
          seg.effect_category === 'video_character' ? 'VideoCharacterEffectType' : 'VideoSceneEffectType';
        lines.push(
          `script.add_effect(cc.${enumName}.${seg.effect_key}, ${trExpr}${trackArg}, params=${JSON.stringify(seg.params).replace(/null/g, 'None')})`,
        );
      } else if (seg.type === 'filter') {
        lines.push(
          `script.add_filter(cc.FilterType.${seg.filter_key}, ${trExpr}${trackArg}, intensity=${seg.intensity})`,
        );
      }
      lines.push('');
    }
  }

  lines.push('script.save()');
  return lines.join('\n');
}
