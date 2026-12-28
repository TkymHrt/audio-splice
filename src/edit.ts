import type { Clip, Recording } from "audio-splice-native";

export const rate = 48000;
export const length = (c: Clip) => c.end - c.start;
export const duration = (clips: Clip[]) =>
  clips.reduce((total, c) => total + length(c), 0);
export const full = (sources: Recording[], source: number): Clip => ({
  source,
  start: 0,
  end: sources[source].frames,
});
export function time(frame: number, precise = true) {
  const ms = Math.round((frame * 1000) / rate);
  const pad = (n: number, places = 2) => String(n).padStart(places, "0");
  return (
    pad(Math.floor(ms / 60000)) +
    ":" +
    pad(Math.floor(ms / 1000) % 60) +
    (precise ? "." + pad(ms % 1000, 3) : "")
  );
}

export function move(clips: Clip[], indices: number[], gap: number) {
  const picked = new Set(indices);
  const group = clips.filter((_, i) => picked.has(i));
  const rest = clips.filter((_, i) => !picked.has(i));
  const at = gap - indices.filter((i) => i < gap).length;
  rest.splice(at, 0, ...group);
  return { clips: rest, indices: group.map((_, i) => at + i) };
}

export function cut(clip: Clip, selection: Clip): Clip[] {
  if (
    clip.source !== selection.source ||
    selection.end <= clip.start ||
    selection.start >= clip.end
  )
    return [clip];
  return [
    { ...clip, end: selection.start },
    { ...clip, start: selection.end },
  ].filter((c) => length(c) > 0);
}

export function split(clip: Clip, at: number): Clip[] {
  return cut(clip, { source: clip.source, start: at, end: at });
}

export function locate(clips: Clip[], offset: number) {
  for (const [index, clip] of clips.entries()) {
    if (offset < length(clip)) return { index, frame: clip.start + offset };
    offset -= length(clip);
  }
}

export function viewport(clip: Clip, center: number, span: number): Clip {
  const size = Math.min(length(clip), Math.max(48, Math.round(span)));
  const start = Math.max(
    clip.start,
    Math.min(clip.end - size, Math.round(center - size / 2)),
  );
  return { source: clip.source, start, end: start + size };
}

export type Edit = { clips: Clip[]; indices: number[] };
export function history() {
  const past: Edit[] = [];
  const future: Edit[] = [];
  return {
    push(current: Edit) {
      past.push(current);
      if (past.length > 100) past.shift();
      future.length = 0;
    },
    step(current: Edit, redo: boolean) {
      const target = (redo ? future : past).pop();
      if (target) (redo ? past : future).push(current);
      return target;
    },
    reset() {
      past.length = future.length = 0;
    },
    availability() {
      return { undo: !!past.length, redo: !!future.length };
    },
  };
}
