import {
  Canvas,
  cleanup,
  effect,
  List,
  type ListRef,
  Text,
  View,
  token,
} from "nsh";
import type { Editor } from "../editor";
import { length, time } from "../edit";
import { Action, Divider, Hint, Icon, ink } from "./controls";
import { MiniWave } from "./waveform";

function Strip(props: { ed: Editor }) {
  const ed = props.ed;
  let stripWidth = 1;
  return (
    <Canvas
      class="h-6 rounded-md overflow-hidden"
      accessibilityLabel="書き出し順の長さの比率"
      onLayout={(e) => (stripWidth = e.bounds.size.width)}
      onPress={(e) => {
        let offset = (e.position.x / stripWidth) * ed.total();
        for (const [i, clip] of ed.clips().entries()) {
          offset -= length(clip);
          if (offset < 0) {
            ed.pick([i]);
            return;
          }
        }
      }}
      draw={(ctx, { width, height }) => {
        let start = 0;
        for (const [i, c] of ed.clips().entries()) {
          const w = (length(c) / ed.total()) * width;
          ctx.fillStyle = ink(c.source);
          ctx.fillRect(start, 0, Math.max(0.5, w - 2), height);
          if (w > 32) {
            ctx.fillStyle = token("card");
            ctx.font = "bold 12px monospace";
            ctx.fillText(String(i + 1).padStart(2, "0"), start + 8, 16);
          }
          start += w;
        }
        if (ed.playing() === "timeline") {
          ctx.fillStyle = token("foreground");
          ctx.fillRect((width * ed.elapsed()) / ed.total(), 0, 3, height);
        }
      }}
    />
  );
}

export function Timeline(props: { ed: Editor }) {
  const ed = props.ed;
  const some = () => ed.indices().length > 0;
  let list: ListRef | undefined;
  effect(() => {
    const i = ed.playingIndex() >= 0 ? ed.playingIndex() : ed.indices().at(-1);
    if (i === undefined || ed.clips().length < 4) return;
    const id = requestAnimationFrame(() =>
      list?.scrollToIndex({ index: i, animated: false, viewPosition: 0.5 }),
    );
    cleanup(() => cancelAnimationFrame(id));
  });
  return (
    <View class="flex-1 gap-3 border-t border-border pt-4">
      <View class="flex-row items-center gap-2">
        <Text class="text-base text-foreground font-semibold">書き出し順</Text>
        <Hint text={ed.clips().length + " クリップ"} />
        <View class="flex-1" />
        <Text class="font-mono text-sm text-foreground">
          {ed.playing() === "timeline" ? time(ed.elapsed()) + " / " : ""}
          {time(ed.total())}
        </Text>
        <Action
          icon={ed.playing() === "timeline" ? "stop" : "play"}
          label={ed.playing() === "timeline" ? "停止" : "通して再生"}
          tone="outline"
          disabled={!ed.clips().length}
          run={() => ed.listen("timeline")}
        />
      </View>
      <If
        when={ed.clips().length > 0}
        else={
          <View class="flex-1 gap-3 items-center justify-center rounded-lg bg-background">
            <Icon name="layers" size={28} color={token("muted-foreground")} />
            <Text class="text-sm text-muted-foreground">
              {ed.sources().length
                ? "波形で範囲を選び、Enter で追加します"
                : "追加したクリップがここに並びます"}
            </Text>
          </View>
        }
      >
        <Strip ed={ed} />
        <List
          class="flex-1"
          ref={(node) => (list = node)}
          each={ed.clips()}
          estimatedItemSize={48}
        >
          {(clip, i) => {
            const selected = () => ed.indices().includes(i());
            const number = () => String(i() + 1).padStart(2, "0");
            return (
              <View
                testID={"clip-" + i()}
                class={`flex-row items-center gap-2 px-2 h-12 rounded-md data-drag-over:bg-muted data-dragging:opacity-50 ${selected() ? "bg-accent" : "hover:bg-background"}`}
                dragValue={i()}
                onDrop={(e) => {
                  if (typeof e.value === "number")
                    ed.reorder(e.value, i() + (e.y > e.height / 2 ? 1 : 0));
                }}
                onPress={(e) =>
                  e.modifiers.control || e.modifiers.shift
                    ? ed.mark(i())
                    : ed.pick([i()])
                }
              >
                <Icon name="grip" color={token("muted-foreground")} />
                <View
                  class="w-7 h-8 justify-center items-center"
                  onPress={() => ed.mark(i())}
                  role="checkbox"
                  accessibilityLabel={"クリップ " + number()}
                  accessibilityState={{ checked: selected() }}
                >
                  <View
                    class={`w-4 h-4 border rounded items-center justify-center ${selected() ? "bg-primary border-primary" : "border-muted-foreground"}`}
                  >
                    <If when={selected()}>
                      <Icon
                        name="check"
                        size={13}
                        color={token("primary-foreground")}
                      />
                    </If>
                  </View>
                </View>
                <Text
                  class="text-xs font-mono w-6"
                  style={{ color: ink(clip().source) }}
                >
                  {ed.playingIndex() === i() ? "▶" : number()}
                </Text>
                <View class="flex-1 gap-1">
                  <Text
                    class="text-sm text-foreground"
                    style={{ numberOfLines: 1 }}
                  >
                    {ed.sources()[clip().source].name}
                  </Text>
                  <Text class="text-xs text-muted-foreground font-mono">
                    {time(clip().start)} ～ {time(clip().end)}
                  </Text>
                </View>
                <MiniWave clip={clip()} />
                <Text class="text-xs text-foreground font-mono w-24 text-right">
                  {time(length(clip()))}
                </Text>
              </View>
            );
          }}
        </List>
        <View class="flex-row items-center gap-1">
          <Action
            label={
              ed.indices().length === ed.clips().length
                ? "選択解除"
                : "すべて選択"
            }
            run={() =>
              ed.pick(
                ed.indices().length === ed.clips().length
                  ? []
                  : ed.clips().map((_, i) => i),
              )
            }
          />
          <Hint text={ed.indices().length + " 件選択"} />
          <View class="flex-1" />
          <Action
            label="上へ"
            icon="up"
            disabled={!some() || ed.indices()[0] === 0}
            run={() => ed.shift(-1)}
          />
          <Action
            label="下へ"
            icon="down"
            disabled={!some() || ed.indices().at(-1) === ed.clips().length - 1}
            run={() => ed.shift(1)}
          />
          <Divider />
          <Action
            label="複製"
            icon="copy"
            disabled={!some()}
            run={ed.duplicate}
          />
          <Action
            label="削除"
            icon="trash"
            tone="danger"
            disabled={!some()}
            run={ed.remove}
          />
        </View>
      </If>
    </View>
  );
}
