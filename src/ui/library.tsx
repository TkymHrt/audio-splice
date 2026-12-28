import { Scroll, Text, View, token } from "nsh";
import { full, time } from "../edit";
import type { Editor } from "../editor";
import { Action, Hint, Icon, ink } from "./controls";
import { MiniWave } from "./waveform";

export function Library(props: { ed: Editor }) {
  const ed = props.ed;
  return (
    <View class="w-64 border-r border-border bg-background p-4 gap-4">
      <View class="flex-row items-center gap-2">
        <Text class="text-base font-semibold text-foreground">元音声</Text>
        <Hint text={String(ed.sources().length)} />
        <View class="flex-1" />
        <Action
          icon="plus"
          label="読み込む"
          tone="soft"
          run={() => ed.importAudio()}
        />
      </View>
      <Scroll class="flex-1" contentClass="gap-2">
        <Each of={ed.sources()} key="index">
          {(track, i) => (
            <View
              class={`gap-2 p-3 rounded-lg border ${ed.source() === i() ? "border-primary bg-card" : "border-transparent hover:bg-muted"}`}
              testID={"source-" + i()}
              onPress={() => {
                ed.pick([]);
                ed.browse(i());
              }}
            >
              <View class="flex-row gap-2 items-center">
                <Icon name="music" color={ink(i())} />
                <Text
                  class="flex-1 text-sm font-medium text-foreground"
                  style={{ numberOfLines: 1 }}
                >
                  {track().name}
                </Text>
              </View>
              <View class="flex-row items-center">
                <MiniWave clip={full(ed.sources(), i())} />
              </View>
              <View class="flex-row items-center gap-2">
                <Hint text={time(track().frames)} />
                <View class="flex-1" />
                <Hint
                  text={
                    ed.clips().filter((c) => c.source === i()).length + " 区間"
                  }
                />
                <Action
                  compact
                  icon="plus"
                  label={track().name + " を全体追加"}
                  run={() => ed.append([full(ed.sources(), i())])}
                />
              </View>
            </View>
          )}
        </Each>
      </Scroll>
      <Action
        tone="outline"
        label="すべて順に追加"
        icon="layers"
        disabled={!ed.sources().length}
        run={() => ed.append(ed.sources().map((_, i) => full(ed.sources(), i)))}
      />
      <View class="items-center">
        <Hint text="WAV · MP3 · FLAC · M4A · AAC · OGG" />
      </View>
    </View>
  );
}

export function Welcome(props: { ed: Editor }) {
  const ed = props.ed;
  return (
    <View class="flex-1 gap-4 items-center justify-center bg-background rounded-lg">
      <Icon name="logo" size={46} color={token("primary")} />
      <Text class="text-xl font-semibold text-foreground">
        音声ファイルをドロップ
      </Text>
      <Hint text="複数のファイルをまとめて読み込めます" />
      <Action
        tone="primary"
        icon="open"
        label="音声を選ぶ"
        run={() => ed.importAudio()}
      />
    </View>
  );
}
