export interface InspectedMaterialReport {
  stickers: { resource_id: string; name: string }[];
  textBubbles: { effect_id: string; resource_id: string; name: string }[];
  textEffects: { resource_id: string; name: string }[];
  videos: { id: string; material_name: string; path: string; duration: number; type: string }[];
  audios: { id: string; name: string; path: string; duration: number }[];
  texts: { id: string; text: string; type: string }[];
  tracks: {
    index: number;
    id: string;
    name: string;
    type: string;
    segmentCount: number;
  }[];
  canvas: { width: number; height: number; fps: number; duration: number };
}

/**
 * Port of pycapcut's ScriptFile.inspect_material() & template overview
 */
export function inspectTemplateDraft(draftJson: Record<string, any>): InspectedMaterialReport {
  const materials = draftJson.materials ?? {};
  const stickers = (materials.stickers ?? []).map((s: any) => ({
    resource_id: String(s.resource_id ?? ''),
    name: String(s.name ?? ''),
  }));

  const effects = materials.effects ?? [];
  const textBubbles = effects
    .filter((e: any) => e.type === 'text_shape')
    .map((e: any) => ({
      effect_id: String(e.effect_id ?? ''),
      resource_id: String(e.resource_id ?? ''),
      name: String(e.name ?? ''),
    }));

  const textEffects = effects
    .filter((e: any) => e.type === 'text_effect')
    .map((e: any) => ({
      resource_id: String(e.resource_id ?? ''),
      name: String(e.name ?? ''),
    }));

  const videos = (materials.videos ?? []).map((v: any) => ({
    id: String(v.id ?? ''),
    material_name: String(v.material_name ?? ''),
    path: String(v.path ?? ''),
    duration: Number(v.duration ?? 0),
    type: String(v.type ?? 'video'),
  }));

  const audios = (materials.audios ?? []).map((a: any) => ({
    id: String(a.id ?? ''),
    name: String(a.name ?? ''),
    path: String(a.path ?? ''),
    duration: Number(a.duration ?? 0),
  }));

  const texts = (materials.texts ?? []).map((t: any) => {
    let textContent = '';
    try {
      const parsed = JSON.parse(t.content);
      textContent = String(parsed.text ?? '');
    } catch {
      textContent = String(t.content ?? '');
    }
    return {
      id: String(t.id ?? ''),
      text: textContent,
      type: String(t.type ?? 'text'),
    };
  });

  const tracks = (draftJson.tracks ?? []).map((tr: any, index: number) => ({
    index,
    id: String(tr.id ?? ''),
    name: String(tr.name ?? ''),
    type: String(tr.type ?? 'unknown'),
    segmentCount: Array.isArray(tr.segments) ? tr.segments.length : 0,
  }));

  return {
    stickers,
    textBubbles,
    textEffects,
    videos,
    audios,
    texts,
    tracks,
    canvas: {
      width: Number(draftJson.canvas_config?.width ?? 1920),
      height: Number(draftJson.canvas_config?.height ?? 1080),
      fps: Number(draftJson.fps ?? 30),
      duration: Number(draftJson.duration ?? 0),
    },
  };
}

/**
 * Port of pycapcut's ScriptFile.replace_text() with style range recalculation
 */
export function replaceTemplateText(
  draftJson: Record<string, any>,
  materialId: string,
  newText: string,
  recalcStyle = true,
): Record<string, any> {
  const copy = JSON.parse(JSON.stringify(draftJson));
  const texts: any[] = copy.materials?.texts ?? [];
  for (const mat of texts) {
    if (mat.id !== materialId) continue;
    try {
      const parsed = JSON.parse(mat.content);
      const oldLen = Math.max(1, String(parsed.text ?? '').length);
      const newLen = newText.length;
      if (recalcStyle && Array.isArray(parsed.styles)) {
        parsed.styles = parsed.styles
          .map((style: any) => {
            if (!Array.isArray(style.range) || style.range.length < 2) return style;
            const start = Math.ceil((style.range[0] / oldLen) * newLen);
            const end = Math.ceil((style.range[1] / oldLen) * newLen);
            return { ...style, range: [start, end] };
          })
          .filter((style: any) => !Array.isArray(style.range) || style.range[0] !== style.range[1]);
      }
      parsed.text = newText;
      mat.content = JSON.stringify(parsed);
    } catch {
      mat.content = newText;
    }
    break;
  }
  return copy;
}

/**
 * Port of pycapcut's ScriptFile.replace_material_by_name()
 */
export function replaceTemplateMaterialByName(
  draftJson: Record<string, any>,
  materialType: 'video' | 'audio',
  materialId: string,
  newName: string,
  newPath: string,
): Record<string, any> {
  const copy = JSON.parse(JSON.stringify(draftJson));
  if (materialType === 'video') {
    for (const v of copy.materials?.videos ?? []) {
      if (v.id === materialId) {
        v.material_name = newName;
        v.path = newPath;
        break;
      }
    }
  } else {
    for (const a of copy.materials?.audios ?? []) {
      if (a.id === materialId) {
        a.name = newName;
        a.path = newPath;
        break;
      }
    }
  }
  return copy;
}
