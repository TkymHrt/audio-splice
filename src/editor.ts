import { batch, cleanup, computed, keymap, signal } from "nsh";
import { AlertDialog } from "nsh/base";
import { FileDialog, Window } from "nsh/desktop";
import { Audio, type Clip, type Recording } from "audio-splice-native";
import {
  cut,
  duration,
  full,
  history,
  length,
  locate,
  move,
  rate,
  split,
  viewport,
  type Edit,
} from "./edit";

const projectFilter = [{ name: "Audio Splice", extensions: ["splice"] }];
const audioFilter = [
  {
    name: "音声ファイル",
    extensions: ["wav", "mp3", "flac", "m4a", "aac", "ogg"],
  },
];
const filename = (path: string) => path.split(/[\\/]/).pop() ?? path;

export const outputFormats = [
  { value: "wav", title: "WAV", detail: "非圧縮", quality: "16 bit" },
  { value: "flac", title: "FLAC", detail: "可逆圧縮", quality: "16 bit" },
  { value: "mp3", title: "MP3", detail: "192 kbps", quality: "192 kbps" },
];

export function createEditor() {
  const output = signal(outputFormats[0]);
  const sources = signal<Recording[]>([]);
  const source = signal(0);
  const clips = signal<Clip[]>([]);
  const indices = signal<number[]>([]);
  const range = signal<Clip>({ source: 0, start: 0, end: 0 });
  const extra = signal<Clip[]>([]);
  const view = signal(range());
  const cursor = signal(0);
  const historyStack = history();
  const available = signal(historyStack.availability());
  const busy = signal("");
  const message = signal("");
  const error = signal("");
  const path = signal("");
  const saved = signal({ clips: clips(), sources: sources() });
  const dirty = computed(
    () => saved().clips !== clips() || saved().sources !== sources(),
  );
  const title = computed(() =>
    path() ? filename(path()).replace(/\.splice$/i, "") : "無題のプロジェクト",
  );
  const current = computed(() => sources()[source()]);
  const total = computed(() => duration(clips()));
  const focus = computed(() =>
    indices().length === 1 ? clips()[indices()[0]] : undefined,
  );
  const hasRange = computed(() => length(range()) > 0);
  const ranges = computed(() => (hasRange() ? [...extra(), range()] : extra()));
  const canSplit = computed(() => {
    const c = focus();
    return (
      !extra().length &&
      !!c &&
      c.source === source() &&
      cursor() > c.start &&
      cursor() < c.end
    );
  });
  const canCut = computed(() => {
    const c = focus(),
      r = range();
    return (
      !extra().length &&
      !!c &&
      hasRange() &&
      c.source === r.source &&
      r.end > c.start &&
      r.start < c.end
    );
  });

  const playing = signal<"source" | "timeline" | null>(null);
  const playingIndex = signal(-1);
  const elapsed = signal(0);
  let timer: number | undefined;

  function stop() {
    clearInterval(timer);
    Audio.stop();
    playing.set(null);
    playingIndex.set(-1);
  }
  cleanup(stop);

  function report(e: unknown) {
    error.set(e instanceof Error ? e.message : String(e));
  }

  function listen(mode: "source" | "timeline") {
    if (busy()) return;
    if (playing()) {
      stop();
      return;
    }
    const queue =
      mode === "timeline"
        ? clips()
        : !current()
          ? []
          : ranges().length
            ? ranges()
            : [
                {
                  ...full(sources(), source()),
                  start: cursor() >= current().frames ? 0 : cursor(),
                },
              ];
    if (!queue.length) return;
    error.set("");
    try {
      Audio.play(queue);
      playing.set(mode);
      elapsed.set(0);
      timer = setInterval(() => {
        const seconds = Audio.position();
        if (seconds < 0) {
          stop();
          return;
        }
        const frame = Math.floor(seconds * rate);
        const head = locate(queue, frame);
        if (!head) return;
        elapsed.set(frame);
        if (mode === "timeline") playingIndex.set(head.index);
        else cursor.set(head.frame);
      }, 32);
    } catch (e) {
      report(e);
    }
  }

  function select(r: Clip, at = r.start) {
    range.set(r);
    cursor.set(at);
  }

  function browse(i: number, clip?: Clip) {
    stop();
    extra.set([]);
    source.set(i);
    const whole = full(sources(), i);
    view.set(whole);
    select(clip ?? { ...whole, end: 0 });
  }

  function pick(items: number[]) {
    indices.set(items);
    if (items.length === 1) {
      const clip = clips()[items[0]];
      browse(clip.source, clip);
    }
  }

  function mark(i: number) {
    const selected = indices();
    pick(
      selected.includes(i)
        ? selected.filter((x) => x !== i)
        : [...selected, i].sort((a, b) => a - b),
    );
  }

  function apply(next: Edit) {
    stop();
    clips.set(next.clips);
    indices.set(next.indices);
    available.set(historyStack.availability());
    error.set("");
    message.set("");
  }
  function edit(next: Edit) {
    if (busy()) return;
    historyStack.push({ clips: clips(), indices: indices() });
    apply(next);
  }
  function undo(redo = false) {
    if (busy()) return;
    const prev = historyStack.step(
      { clips: clips(), indices: indices() },
      redo,
    );
    if (prev) {
      apply(prev);
      pick(prev.indices);
    }
  }
  function append(parts: Clip[]) {
    if (!parts.length || busy()) return;
    const start = clips().length;
    edit({
      clips: [...clips(), ...parts],
      indices: parts.map((_, i) => start + i),
    });
    message.set(parts.length + " 区間を末尾に追加しました");
  }

  function add() {
    if (!current() || busy()) return;
    append(ranges().length ? ranges() : [full(sources(), source())]);
    if (extra().length) resetRange();
  }

  function replace(parts: Clip[]) {
    if (!focus()) return;
    const i = indices()[0];
    const next = clips().slice();
    next.splice(i, 1, ...parts);
    edit({ clips: next, indices: parts.map((_, j) => i + j) });
  }
  function divide() {
    const c = focus();
    if (busy() || !c || !canSplit()) return;
    replace(split(c, cursor()));
  }
  function removeRange() {
    const c = focus();
    if (!busy() && c && canCut()) replace(cut(c, range()));
  }
  function trim() {
    if (!busy() && focus() && ranges().length && focus()?.source === source())
      replace(ranges());
  }
  function remove() {
    if (indices().length)
      edit({
        clips: clips().filter((_, i) => !indices().includes(i)),
        indices: [],
      });
  }
  function duplicate() {
    append(clips().filter((_, i) => indices().includes(i)));
  }
  function reorder(from: number, gap: number) {
    if (!clips()[from]) return;
    const group = indices().includes(from) ? indices() : [from];
    const next = move(clips(), group, gap);
    if (next.clips.some((c, i) => c !== clips()[i])) edit(next);
  }
  function shift(by: number) {
    const group = indices();
    if (group.length)
      reorder(
        group[0],
        by < 0
          ? Math.max(0, group[0] - 1)
          : Math.min(clips().length, group[group.length - 1] + 2),
      );
  }

  function zoom(factor: number, anchor = cursor()) {
    if (!current()) return;
    const size = length(view()) / factor;
    view.set(viewport(full(sources(), source()), anchor, size));
  }
  function pan(by: number) {
    const v = view();
    if (current())
      view.set(
        viewport(
          full(sources(), source()),
          (v.start + v.end) / 2 + by * length(v),
          length(v),
        ),
      );
  }
  function nudge(direction: number, extend = false) {
    if (!current()) return;
    stop();
    const next = Math.max(
      0,
      Math.min(
        current().frames,
        cursor() + direction * Math.max(1, Math.round(length(view()) / 1000)),
      ),
    );
    const anchor = extend
      ? cursor() === range().start
        ? range().end
        : range().start
      : next;
    select(
      {
        source: source(),
        start: Math.min(anchor, next),
        end: Math.max(anchor, next),
      },
      next,
    );
    if (next < view().start || next > view().end) zoom(1, next);
  }
  function resetRange() {
    extra.set([]);
    if (current()) select({ source: source(), start: cursor(), end: cursor() });
  }

  async function run(label: string, work: () => Promise<void>) {
    if (busy()) return;
    stop();
    busy.set(label);
    message.set("");
    error.set("");
    try {
      await work();
    } catch (e) {
      report(e);
    } finally {
      busy.set("");
    }
  }
  async function confirmDiscard() {
    if (!dirty()) return true;
    const action = await AlertDialog.show({
      title: "変更を破棄しますか？",
      description: "保存していない編集内容が失われます。",
      actions: [
        { id: "cancel", label: "キャンセル", role: "cancel" },
        { id: "discard", label: "破棄", role: "destructive" },
      ],
    });
    return action.action === "discard";
  }
  function open(newProject = false) {
    return run("プロジェクトを開いています", async () => {
      const file = newProject
        ? ""
        : await FileDialog.openFile({ filters: projectFilter });
      if (file === null || !(await confirmDiscard())) return;
      const session = file
        ? await Audio.open(file)
        : { sources: [], clips: [] };
      if (!file) Audio.clear();
      batch(() => {
        path.set(file);
        sources.set(session.sources);
        historyStack.reset();
        apply({ clips: session.clips, indices: [] });
        saved.set(session);
        if (session.sources.length) browse(0);
        else {
          source.set(0);
          select({ source: 0, start: 0, end: 0 });
          view.set(range());
        }
      });
    });
  }
  function importAudio(files?: string[]) {
    return run("音声を読み込んでいます", async () => {
      const paths =
        files ?? (await FileDialog.openFiles({ filters: audioFilter }));
      if (!paths.length) return;
      const start = sources().length;
      const added = await Audio.importFiles(paths);
      batch(() => {
        sources.set([...sources(), ...added]);
        indices.set([]);
        browse(start);
        message.set(added.length + " 件の音声を読み込みました");
      });
    });
  }
  function save(as = false) {
    if (!sources().length) return;
    return run("保存しています", async () => {
      const target =
        (!as && path()) ||
        (await FileDialog.saveFile({
          fileName: title() + ".splice",
          filters: projectFilter,
        }));
      if (!target) return;
      await Audio.save(target, clips());
      path.set(target);
      saved.set({ clips: clips(), sources: sources() });
      message.set(filename(target) + " を保存しました");
    });
  }
  function exportAudio() {
    if (!clips().length) return;
    const { title: name, value: extension } = output();
    return run(name + "を書き出しています", async () => {
      const target = await FileDialog.saveFile({
        fileName: title() + "." + extension,
        filters: [{ name, extensions: [extension] }],
      });
      if (!target) return;
      await Audio.exportAudio(target, clips(), extension);
      message.set(filename(target) + " を書き出しました");
    });
  }
  async function close() {
    if (!busy() && (await confirmDiscard())) Window.get("main")?.close();
  }

  cleanup(
    keymap.bind({
      "mod+o": () => open(),
      "mod+n": () => open(true),
      "mod+s": () => save(),
      "mod+shift+s": () => save(true),
      "mod+i": () => importAudio(),
      "mod+e": exportAudio,
      "mod+z": () => undo(),
      "mod+y": () => undo(true),
      "mod+shift+z": () => undo(true),
      "mod+a": () => pick(clips().map((_, i) => i)),
      "mod+d": duplicate,
      space: () => listen("source"),
      "shift+space": () => listen("timeline"),
      enter: add,
      delete: remove,
      "shift+delete": removeRange,
      s: divide,
      t: trim,
      escape: () => {
        stop();
        resetRange();
      },
      "alt+up": () => shift(-1),
      "alt+down": () => shift(1),
      left: () => nudge(-1),
      right: () => nudge(1),
      "shift+left": () => nudge(-1, true),
      "shift+right": () => nudge(1, true),
      plus: () => zoom(2),
      minus: () => zoom(0.5),
      "0": () => zoom(0.000001),
    }),
  );
  return {
    sources,
    source,
    current,
    clips,
    indices,
    range,
    ranges,
    extra,
    view,
    cursor,
    available,
    busy,
    message,
    error,
    dirty,
    title,
    total,
    focus,
    hasRange,
    canSplit,
    canCut,
    playing,
    playingIndex,
    elapsed,
    stop,
    listen,
    select,
    browse,
    pick,
    mark,
    undo,
    append,
    add,
    divide,
    removeRange,
    trim,
    remove,
    duplicate,
    reorder,
    shift,
    zoom,
    pan,
    resetRange,
    open,
    importAudio,
    save,
    output,
    exportAudio,
    close,
  };
}
export type Editor = ReturnType<typeof createEditor>;
