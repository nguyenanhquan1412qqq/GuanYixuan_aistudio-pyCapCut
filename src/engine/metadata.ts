import rawMetadata from '../data/metadata.json';
import {
  AnimationMetaItem,
  EffectMetaItem,
  MaskMetaItem,
  MetadataCatalog,
  TransitionMetaItem,
} from './types';

export const METADATA: MetadataCatalog = rawMetadata as MetadataCatalog;

export const METADATA_CATEGORIES: {
  id: keyof MetadataCatalog;
  label: string;
  enumName: string;
  kind: 'effect' | 'animation' | 'mask' | 'transition';
}[] = [
  { id: 'fonts', label: 'Fonts', enumName: 'FontType', kind: 'effect' },
  { id: 'masks', label: 'Masks', enumName: 'MaskType', kind: 'mask' },
  { id: 'mix_modes', label: 'Blend Modes', enumName: 'MixModeType', kind: 'effect' },
  { id: 'transitions', label: 'Transitions', enumName: 'TransitionType', kind: 'transition' },
  { id: 'filters', label: 'Filters', enumName: 'FilterType', kind: 'effect' },
  { id: 'video_intros', label: 'Video Intro', enumName: 'IntroType', kind: 'animation' },
  { id: 'video_outros', label: 'Video Outro', enumName: 'OutroType', kind: 'animation' },
  { id: 'video_groups', label: 'Video Combo', enumName: 'GroupAnimationType', kind: 'animation' },
  { id: 'text_intros', label: 'Text Intro', enumName: 'TextIntro', kind: 'animation' },
  { id: 'text_outros', label: 'Text Outro', enumName: 'TextOutro', kind: 'animation' },
  { id: 'text_loops', label: 'Text Loop', enumName: 'TextLoopAnim', kind: 'animation' },
  { id: 'audio_scene_effects', label: 'Audio Scene', enumName: 'AudioSceneEffectType', kind: 'effect' },
  { id: 'tone_effects', label: 'Voice Tones', enumName: 'ToneEffectType', kind: 'effect' },
  { id: 'video_scene_effects', label: 'Video Scene FX', enumName: 'VideoSceneEffectType', kind: 'effect' },
  { id: 'video_character_effects', label: 'Character FX', enumName: 'VideoCharacterEffectType', kind: 'effect' },
];

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[\s_]/g, '');
}

export function findEffectMeta(
  list: EffectMetaItem[],
  keyOrName?: string,
): EffectMetaItem | undefined {
  if (!keyOrName) return undefined;
  const norm = normalizeName(keyOrName);
  return list.find((item) => item.key === keyOrName || normalizeName(item.key) === norm || normalizeName(item.name) === norm);
}

export function findAnimationMeta(
  list: AnimationMetaItem[],
  keyOrName?: string,
): AnimationMetaItem | undefined {
  if (!keyOrName) return undefined;
  const norm = normalizeName(keyOrName);
  return list.find((item) => item.key === keyOrName || normalizeName(item.key) === norm || normalizeName(item.name) === norm);
}

export function findMaskMeta(keyOrName?: string): MaskMetaItem | undefined {
  if (!keyOrName) return undefined;
  const norm = normalizeName(keyOrName);
  return METADATA.masks.find((item) => item.key === keyOrName || normalizeName(item.key) === norm || normalizeName(item.name) === norm);
}

export function findTransitionMeta(keyOrName?: string): TransitionMetaItem | undefined {
  if (!keyOrName) return undefined;
  const norm = normalizeName(keyOrName);
  return METADATA.transitions.find((item) => item.key === keyOrName || normalizeName(item.key) === norm || normalizeName(item.name) === norm);
}

export const TOTAL_METADATA_COUNT = Object.values(METADATA).reduce((acc, arr) => acc + arr.length, 0);
