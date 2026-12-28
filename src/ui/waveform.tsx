import { Canvas, computed, signal, Text, token, View } from "nsh";
import { Audio, type Clip } from "audio-splice-native";
import { duration, length, time } from "../edit";
import type { Editor } from "../editor";
import { ink, Action, Hint, Divider } from "./controls";

export function MiniWave(p: { clip: Clip }) {
  const bins = computed(() => Audio.peaks(p.clip, 96));
  return (
    <Canvas
      class="flex-1 h-7"
      draw={(ctx, { width, height }) => {
        ctx.fillStyle = ink(p.clip.source);
        const step = width / bins().length;
        bins().forEach((value, i) => {
          const h = Math.max(1, value * height);
          ctx.fillRect(i * step, (height - h) / 2, Math.max(1, step * 0.7), h);
        });
      }}
    />
  );
}

function Surface(props: { ed: Editor }) {
  const ed = props.ed;
  const width = signal(1);
  const peaks = computed(() => Audio.peaks(ed.view(), Math.ceil(width() / 2)));
  const x = (frame: number) =>
    ((frame - ed.view().start) * width()) / length(ed.view());
  function frame(x: number) {
    const v = ed.view();
    return Math.round(
      v.start + Math.max(0, Math.min(1, x / width())) * length(v),
    );
  }
  let anchor = 0;
  function drag(x: number) {
    const at = frame(x);
    ed.select(
      {
        source: ed.source(),
        start: Math.min(anchor, at),
        end: Math.max(anchor, at),
      },
      at,
    );
  }
  return (
    <View class="flex-1 min-h-24 bg-background rounded-lg overflow-hidden">
      <Canvas
        testID="wave"
        class="flex-1"
        accessibilityLabel="波形。左右キーで移動、Shift と左右キーで範囲選択"
        focusable
        onLayout={(e) => width.set(Math.max(1, e.bounds.size.width))}
        onStartShouldSetResponder={() => !ed.busy()}
        onResponderGrant={(e) => {
          ed.stop();
          const r = ed.range();
          const pos = e.locationX;
          ed.extra.set(e.modifiers.control ? ed.ranges() : []);
          anchor = e.modifiers.control
            ? frame(pos)
            : ed.hasRange() && Math.abs(x(r.start) - pos) < 7
              ? r.end
              : ed.hasRange() && Math.abs(x(r.end) - pos) < 7
                ? r.start
                : frame(pos);
          drag(pos);
        }}
        onResponderMove={(e) => drag(e.locationX)}
        onResponderRelease={(e) => drag(e.locationX)}
        onWheel={(e) =>
          ed.zoom(e.delta.y > 0 ? 0.8 : 1.25, frame(e.position.x))
        }
        draw={(ctx, { width: w, height: h }) => {
          const v = ed.view(),
            r = ed.range();
          const mid = h / 2 + 6;
          const start = x(r.start),
            end = x(r.end);
          ctx.fillStyle = token("selection");
          for (const part of ed.ranges())
            ctx.fillRect(
              x(part.start),
              22,
              x(part.end) - x(part.start),
              h - 22,
            );
          const ideal = length(v) / Math.max(2, Math.floor(w / 112));
          const power = 10 ** Math.floor(Math.log10(ideal / 48000));
          const stepFrames = Math.max(
            1,
            Math.round(
              ([1, 2, 5, 10].find((n) => n * power * 48000 >= ideal) ?? 10) *
                power *
                48000,
            ),
          );
          ctx.font = "12px monospace";
          for (
            let t = Math.ceil(v.start / stepFrames) * stepFrames;
            t < v.end;
            t += stepFrames
          ) {
            const pixel = Math.round(x(t));
            ctx.fillStyle = token("grid");
            ctx.fillRect(pixel, 22, 1, h - 22);
            ctx.fillStyle = token("muted-foreground");
            if (pixel < w - 88) ctx.fillText(time(t), pixel + 6, 15);
          }
          ctx.fillStyle = token("border");
          ctx.fillRect(0, mid, w, 1);
          ctx.fillStyle = ink(v.source);
          for (const clip of ed.clips()) {
            if (clip.source === v.source)
              ctx.fillRect(
                x(clip.start),
                h - 5,
                Math.max(1, x(clip.end) - x(clip.start) - 1),
                3,
              );
          }
          const step = w / peaks().length;
          peaks().forEach((value, i) => {
            const height = Math.max(1, value * (h - 46));
            ctx.fillRect(
              i * step,
              mid - height / 2,
              Math.max(1, step - 0.5),
              height,
            );
          });
          if (ed.hasRange()) {
            ctx.fillStyle = token("primary");
            for (const edge of [start, end]) {
              ctx.fillRect(edge - 1, 22, 2, h - 22);
              ctx.fillRect(edge - 4, 22, 8, 9);
            }
          }
          ctx.fillStyle = token("playhead");
          const pos = Math.min(w - 2, Math.max(0, x(ed.cursor())));
          if (ed.cursor() >= v.start && ed.cursor() <= v.end) {
            ctx.fillRect(pos, 22, 1.5, h - 22);
            ctx.beginPath();
            ctx.moveTo(pos - 5, 22);
            ctx.lineTo(pos + 5, 22);
            ctx.lineTo(pos, 29);
            ctx.fill();
          }
        }}
      />
    </View>
  );
}

export function Waveform(props: { ed: Editor }) {
  const ed = props.ed;
  const ratio = () => ed.current().frames / length(ed.view());
  const same = () => ed.focus()?.source === ed.source();
  return (
    <View class="flex-1 gap-3">
      <View class="flex-row items-center gap-2">
        <IconDot color={ink(ed.source())} />
        <Text
          class="text-base font-semibold text-foreground flex-1"
          style={{ numberOfLines: 1 }}
        >
          {ed.current().name}
        </Text>
        <Hint text={time(ed.current().frames)} />
        <Divider />
        <Action
          compact
          label="前へ"
          icon="left"
          disabled={ed.view().start === 0}
          run={() => ed.pan(-0.75)}
        />
        <Action
          compact
          label="縮小"
          icon="minus"
          disabled={ratio() <= 1}
          run={() => ed.zoom(0.5)}
        />
        <Text class="text-xs text-muted-foreground text-center w-14">
          {ratio().toFixed(ratio() < 10 ? 1 : 0)}×
        </Text>
        <Action
          compact
          label="拡大"
          icon="plus"
          disabled={length(ed.view()) <= 48}
          run={() => ed.zoom(2)}
        />
        <Action
          compact
          label="次へ"
          icon="right"
          disabled={ed.view().end >= ed.current().frames}
          run={() => ed.pan(0.75)}
        />
        <Action
          compact
          label="全体表示"
          icon="fit"
          run={() => ed.zoom(0.000001)}
        />
      </View>
      <Surface ed={ed} />
      <View class="flex-row items-center gap-3">
        <Action
          tone="soft"
          icon={ed.playing() ? "stop" : "play"}
          label={ed.playing() ? "停止" : "試聴"}
          run={() => ed.listen("source")}
        />
        <Text class="font-mono text-sm text-foreground">
          {time(ed.cursor())}
        </Text>
        <Divider />
        <View class="flex-1">
          <Text
            class="text-xs text-muted-foreground"
            style={{ numberOfLines: 1 }}
          >
            {ed.extra().length
              ? ed.ranges().length + " 区間を選択中"
              : ed.hasRange()
                ? time(ed.range().start) + "  ～  " + time(ed.range().end)
                : "ドラッグで選択、Ctrl で範囲を追加"}
          </Text>
        </View>
        <If when={ed.ranges().length > 0}>
          <Hint text={time(duration(ed.ranges()))} />
          <Action compact label="範囲を解除" icon="close" run={ed.resetRange} />
        </If>
        <Action
          tone="primary"
          id="add"
          icon="plus"
          label={ed.ranges().length ? "選択範囲を追加" : "音声全体を追加"}
          run={ed.add}
        />
      </View>
      <View class="flex-row gap-1 items-center">
        <Action
          label="分割"
          icon="split"
          disabled={!ed.canSplit()}
          run={ed.divide}
        />
        <Action
          label="トリミング"
          icon="trim"
          disabled={!ed.hasRange() || !same()}
          run={ed.trim}
        />
        <Action
          label="範囲を削除"
          icon="cut"
          disabled={!ed.canCut()}
          run={ed.removeRange}
        />
        <View class="flex-1 items-end">
          <Hint
            text={
              ed.focus() && same()
                ? "編集対象  #" + String(ed.indices()[0] + 1).padStart(2, "0")
                : "下のクリップを選ぶと編集できます"
            }
          />
        </View>
      </View>
    </View>
  );
}

export function IconDot(p: { color: string }) {
  return (
    <View class="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
  );
}
