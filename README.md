# pyCapCut Web Studio

An interactive TypeScript/React web application migrated from the Python `pyCapCut` library for generating, previewing, inspecting, and editing CapCut drafts directly in the browser.

## Features Ported

- **Multi-Track Timeline Studio**: Pre-loaded with the `demo.py` tutorial project (`video.mp4`, `sticker.gif`, `audio.mp3`, animated title, keyframes, transitions, and blur background fill). Add/manage Video, Audio, Text, Effect, Filter, and Sticker tracks.
- **Segment Inspector**: Configure timing, speed, pitch modification (`is_tone_modify`), audio fades, clip transforms, masks (`MaskType`), chroma keying (`#RRGGBBAA`), blend modes (`MixModeType`), background filling, transitions, filters, text styling (font, stroke, background, shadow, bubble & fancy text IDs), and linear keyframes.
- **SRT Subtitle Import**: Parse and import `.srt` subtitle files with configurable time offset, track name, font size, color, and automatic line wrapping.
- **Template Mode**: Load any plaintext CapCut `draft_content.json` to extract resource IDs (`inspect_material`), replace text segments while recalculating style ranges (`replace_text`), and swap media paths (`replace_material_by_name`).
- **Complete CapCut Metadata Catalog**: Search and apply all 4,957 extracted CapCut metadata resources across all 15 enum categories (Fonts, Masks, Blend Modes, Transitions, Filters, Video/Text Animations, Audio Scene Effects, Voice Tones, and Video Scene/Character Effects).
- **Draft Export & Python Codegen**: Inspect and download CapCut-compatible `draft_content.json`, `draft_meta_info.json`, a ready-to-open Draft `.zip` archive, or the equivalent `pycapcut` Python script.

## Development

```bash
npm install
npm run dev
```

The development server runs on `http://0.0.0.0:3000`.
