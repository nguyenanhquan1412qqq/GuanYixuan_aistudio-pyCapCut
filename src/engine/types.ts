export type TrackType = 'video' | 'audio' | 'text' | 'effect' | 'filter' | 'sticker';

export enum KeyframeProperty {
  position_x = 'KFTypePositionX',
  position_y = 'KFTypePositionY',
  rotation = 'KFTypeRotation',
  scale_x = 'KFTypeScaleX',
  scale_y = 'KFTypeScaleY',
  uniform_scale = 'UNIFORM_SCALE',
  alpha = 'KFTypeAlpha',
  saturation = 'KFTypeSaturation',
  contrast = 'KFTypeContrast',
  brightness = 'KFTypeBrightness',
  volume = 'KFTypeVolume',
}

export interface EffectParamMeta {
  name: string;
  default_value: number;
  min_value: number;
  max_value: number;
}

export interface EffectMetaItem {
  key: string;
  name: string;
  is_vip: boolean;
  resource_id: string;
  effect_id: string;
  md5: string;
  params: EffectParamMeta[];
}

export interface AnimationMetaItem {
  key: string;
  name: string;
  is_vip: boolean;
  duration: number;
  resource_id: string;
  effect_id: string;
  md5: string;
}

export interface MaskMetaItem {
  key: string;
  name: string;
  resource_type: string;
  resource_id: string;
  effect_id: string;
  md5: string;
  default_aspect_ratio: number;
}

export interface TransitionMetaItem {
  key: string;
  name: string;
  is_vip: boolean;
  resource_id: string;
  effect_id: string;
  md5: string;
  default_duration: number;
  is_overlap: boolean;
}

export interface MetadataCatalog {
  fonts: EffectMetaItem[];
  masks: MaskMetaItem[];
  transitions: TransitionMetaItem[];
  filters: EffectMetaItem[];
  mix_modes: EffectMetaItem[];
  video_intros: AnimationMetaItem[];
  video_outros: AnimationMetaItem[];
  video_groups: AnimationMetaItem[];
  text_intros: AnimationMetaItem[];
  text_outros: AnimationMetaItem[];
  text_loops: AnimationMetaItem[];
  audio_scene_effects: EffectMetaItem[];
  tone_effects: EffectMetaItem[];
  video_scene_effects: EffectMetaItem[];
  video_character_effects: EffectMetaItem[];
}

export interface Timerange {
  start: number; // microseconds
  duration: number; // microseconds
}

export interface ClipSettings {
  alpha: number;
  flip_horizontal: boolean;
  flip_vertical: boolean;
  rotation: number;
  scale_x: number;
  scale_y: number;
  transform_x: number;
  transform_y: number;
}

export interface KeyframeItem {
  id: string;
  property: KeyframeProperty;
  time_offset: number; // microseconds relative to segment start
  value: number;
}

export interface AudioFadeConfig {
  in_duration: number; // microseconds
  out_duration: number; // microseconds
}

export interface MaskConfig {
  mask_key: string;
  center_x: number;
  center_y: number;
  size: number;
  rotation: number;
  feather: number;
  invert: boolean;
  rect_width?: number;
  round_corner: number;
}

export interface ChromaConfig {
  color: string; // #RRGGBBAA
  intensity: number; // 0-100
  shadow: number; // 0-100
  edge_smooth: number; // 0-100
  spill: number; // 0-100
}

export interface BackgroundFillingConfig {
  fill_type: 'blur' | 'color';
  blur: number; // 0-1
  color: string; // #RRGGBBAA
}

export interface SegmentEffectItem {
  id: string;
  category: 'video_scene' | 'video_character' | 'audio_scene' | 'tone';
  effect_key: string;
  params: (number | null)[];
}

export interface SegmentFilterItem {
  id: string;
  filter_key: string;
  intensity: number; // 0-100
}

export interface SegmentAnimationItem {
  id: string;
  slot: 'in' | 'out' | 'group' | 'loop';
  animation_key: string;
  duration?: number; // microseconds
}

export interface SegmentTransitionConfig {
  transition_key: string;
  duration?: number; // microseconds
}

export interface TextStyleConfig {
  size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  color: [number, number, number]; // 0-1 RGB
  alpha: number;
  align: 0 | 1 | 2;
  vertical: boolean;
  letter_spacing: number;
  line_spacing: number;
  auto_wrapping: boolean;
  max_line_width: number;
}

export interface TextBorderConfig {
  enabled: boolean;
  alpha: number;
  color: [number, number, number];
  width: number; // 0-100
}

export interface TextBackgroundConfig {
  enabled: boolean;
  style: 1 | 2;
  alpha: number;
  color: string; // #RRGGBB
  round_radius: number;
  height: number;
  width: number;
  horizontal_offset: number;
  vertical_offset: number;
}

export interface TextShadowConfig {
  enabled: boolean;
  alpha: number;
  color: [number, number, number];
  diffuse: number;
  distance: number;
  angle: number;
}

export interface BaseSegmentData {
  id: string;
  type: TrackType;
  label: string;
  target_timerange: Timerange;
  keyframes: KeyframeItem[];
}

export interface VideoSegmentData extends BaseSegmentData {
  type: 'video';
  material_name: string;
  material_path: string;
  preview_url?: string;
  material_type: 'video' | 'photo';
  material_duration: number; // microseconds
  width: number;
  height: number;
  source_timerange: Timerange;
  speed: number;
  volume: number;
  change_pitch: boolean;
  clip_settings: ClipSettings;
  fade?: AudioFadeConfig;
  mask?: MaskConfig;
  chroma?: ChromaConfig;
  mix_mode_key?: string;
  background_filling?: BackgroundFillingConfig;
  transition?: SegmentTransitionConfig;
  animations: SegmentAnimationItem[];
  effects: SegmentEffectItem[];
  filters: SegmentFilterItem[];
}

export interface AudioSegmentData extends BaseSegmentData {
  type: 'audio';
  material_name: string;
  material_path: string;
  preview_url?: string;
  material_duration: number;
  source_timerange: Timerange;
  speed: number;
  volume: number;
  change_pitch: boolean;
  fade?: AudioFadeConfig;
  effects: SegmentEffectItem[];
}

export interface TextSegmentData extends BaseSegmentData {
  type: 'text';
  text: string;
  font_key?: string;
  style: TextStyleConfig;
  clip_settings: ClipSettings;
  border?: TextBorderConfig;
  background?: TextBackgroundConfig;
  shadow?: TextShadowConfig;
  bubble?: { effect_id: string; resource_id: string };
  fancy_effect_id?: string;
  animations: SegmentAnimationItem[];
}

export interface StickerSegmentData extends BaseSegmentData {
  type: 'sticker';
  resource_id: string;
  clip_settings: ClipSettings;
}

export interface EffectSegmentData extends BaseSegmentData {
  type: 'effect';
  effect_category: 'video_scene' | 'video_character';
  effect_key: string;
  params: (number | null)[];
}

export interface FilterSegmentData extends BaseSegmentData {
  type: 'filter';
  filter_key: string;
  intensity: number;
}

export type DraftSegment =
  | VideoSegmentData
  | AudioSegmentData
  | TextSegmentData
  | StickerSegmentData
  | EffectSegmentData
  | FilterSegmentData;

export interface DraftTrack {
  id: string;
  type: TrackType;
  name: string;
  relative_index: number;
  mute: boolean;
  segments: DraftSegment[];
}

export interface DraftProject {
  name: string;
  width: number;
  height: number;
  fps: number;
  maintrack_adsorb: boolean;
  tracks: DraftTrack[];
}
