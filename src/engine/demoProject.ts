import { SEC, tim, trangeSeconds } from './timeUtil';
import { ClipSettings, DraftProject, KeyframeProperty, TextStyleConfig } from './types';

export function defaultClipSettings(overrides: Partial<ClipSettings> = {}): ClipSettings {
  return {
    alpha: 1.0,
    flip_horizontal: false,
    flip_vertical: false,
    rotation: 0.0,
    scale_x: 1.0,
    scale_y: 1.0,
    transform_x: 0.0,
    transform_y: 0.0,
    ...overrides,
  };
}

export function defaultTextStyle(overrides: Partial<TextStyleConfig> = {}): TextStyleConfig {
  return {
    size: 8.0,
    bold: false,
    italic: false,
    underline: false,
    color: [1.0, 1.0, 1.0],
    alpha: 1.0,
    align: 1,
    vertical: false,
    letter_spacing: 0,
    line_spacing: 0,
    auto_wrapping: false,
    max_line_width: 0.82,
    ...overrides,
  };
}

/**
 * Exact recreation of pycapcut's demo.py tutorial project, pre-wired with the
 * repository's bundled tutorial media assets under /tutorial/*.
 */
export function createDemoProject(): DraftProject {
  const videoEnd = tim('4.2s');
  const gifDuration = Math.round(2.4 * SEC);

  return {
    name: 'demo',
    width: 1920,
    height: 1080,
    fps: 30,
    maintrack_adsorb: true,
    tracks: [
      {
        id: 'track-text-1',
        type: 'text',
        name: 'Text',
        relative_index: 0,
        mute: false,
        segments: [
          {
            id: 'seg-text-demo',
            type: 'text',
            label: 'Title Overlay',
            text: '据说pyCapCut\n效果还不错?',
            target_timerange: trangeSeconds(0, { duration: 4.2 }),
            font_key: '悠然体',
            style: defaultTextStyle({
              size: 8.0,
              color: [1.0, 1.0, 0.0],
              align: 1,
            }),
            clip_settings: defaultClipSettings({
              transform_y: -0.8,
            }),
            bubble: {
              effect_id: '7446997603268496646',
              resource_id: '7446997603268496646',
            },
            fancy_effect_id: '7336825073334078725',
            animations: [
              {
                id: 'anim-text-outro-1',
                slot: 'out',
                animation_key: '故障闪动',
                duration: tim('1s'),
              },
            ],
            keyframes: [],
          },
        ],
      },
      {
        id: 'track-video-1',
        type: 'video',
        name: 'Main Video',
        relative_index: 0,
        mute: false,
        segments: [
          {
            id: 'seg-video-demo',
            type: 'video',
            label: 'video.mp4',
            material_name: 'video.mp4',
            material_path: 'readme_assets/tutorial/video.mp4',
            preview_url: '/tutorial/video.mp4',
            material_type: 'video',
            material_duration: 5 * SEC,
            width: 1920,
            height: 1080,
            source_timerange: trangeSeconds(0, { duration: 4.2 }),
            target_timerange: trangeSeconds(0, { duration: 4.2 }),
            speed: 1.0,
            volume: 1.0,
            change_pitch: false,
            clip_settings: defaultClipSettings(),
            transition: {
              transition_key: '信号故障',
            },
            animations: [
              {
                id: 'anim-vid-intro-1',
                slot: 'in',
                animation_key: '噪点拽入',
              },
            ],
            effects: [],
            filters: [],
            keyframes: [
              {
                id: 'kf-1',
                property: KeyframeProperty.position_x,
                time_offset: 0,
                value: -2,
              },
              {
                id: 'kf-2',
                property: KeyframeProperty.position_x,
                time_offset: tim('0.5s'),
                value: 0,
              },
            ],
          },
          {
            id: 'seg-gif-demo',
            type: 'video',
            label: 'sticker.gif',
            material_name: 'sticker.gif',
            material_path: 'readme_assets/tutorial/sticker.gif',
            preview_url: '/tutorial/sticker.gif',
            material_type: 'video',
            material_duration: gifDuration,
            width: 480,
            height: 480,
            source_timerange: { start: 0, duration: gifDuration },
            target_timerange: { start: videoEnd, duration: gifDuration },
            speed: 1.0,
            volume: 1.0,
            change_pitch: false,
            clip_settings: defaultClipSettings(),
            background_filling: {
              fill_type: 'blur',
              blur: 0.0625,
              color: '#00000000',
            },
            animations: [],
            effects: [],
            filters: [],
            keyframes: [],
          },
        ],
      },
      {
        id: 'track-audio-1',
        type: 'audio',
        name: 'Audio',
        relative_index: 0,
        mute: false,
        segments: [
          {
            id: 'seg-audio-demo',
            type: 'audio',
            label: 'audio.mp3',
            material_name: 'audio.mp3',
            material_path: 'readme_assets/tutorial/audio.mp3',
            preview_url: '/tutorial/audio.mp3',
            material_duration: 10 * SEC,
            source_timerange: trangeSeconds(0, { duration: 5 }),
            target_timerange: trangeSeconds(0, { duration: 5 }),
            speed: 1.0,
            volume: 0.6,
            change_pitch: false,
            fade: {
              in_duration: tim('1s'),
              out_duration: 0,
            },
            effects: [],
            keyframes: [],
          },
        ],
      },
    ],
  };
}
