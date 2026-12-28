import {
  colorScheme,
  mount,
  setColorScheme,
  signal,
  Text,
  token,
  View,
} from "nsh";
import { Window } from "nsh/desktop";
import { createEditor } from "./src/editor";
import { Action, Divider, Hint, Icon } from "./src/ui/controls";
import { Library, Welcome } from "./src/ui/library";
import { Waveform } from "./src/ui/waveform";
import { Timeline } from "./src/ui/timeline";

function App() {
  const ed = createEditor();
  const over = signal(false);
  return (
    <Window
      id="main"
      title={ed.title() + (ed.dirty() ? " *" : "") + " | Audio Splice"}
      defaultSize={{ width: 1180, height: 820 }}
      minSize={{ width: 1024, height: 690 }}
      closeOnPress={false}
      onClosePress={() => ed.close()}
    >
      {() => (
        <View
          class="flex-1 bg-card"
          testID="workspace"
          onFileDragEnter={() => over.set(true)}
          onFileDragLeave={() => over.set(false)}
          onFileDrop={(e) => {
            over.set(false);
            const paths = e.uris.map((uri) =>
              decodeURIComponent(
                uri
                  .replace(/^file:\/\/\/(?=[A-Za-z]:)/, "")
                  .replace(/^file:\/\//, ""),
              ),
            );
            if (paths.length) ed.importAudio(paths);
          }}
        >
          <View class="h-16 flex-row gap-2 px-4 items-center border-b border-border">
            <Icon name="logo" color={token("primary")} size={26} />
            <Text class="text-base font-semibold text-foreground">
              Audio Splice
            </Text>
            <Divider />
            <Text
              class="text-sm text-muted-foreground flex-1"
              style={{ numberOfLines: 1 }}
            >
              {ed.title()}
              {ed.dirty() ? "  •" : ""}
            </Text>
            <Action
              label="元に戻す"
              compact
              icon="undo"
              disabled={!ed.available().undo}
              run={() => ed.undo()}
            />
            <Action
              label="やり直す"
              compact
              icon="redo"
              disabled={!ed.available().redo}
              run={() => ed.undo(true)}
            />
            <Divider />
            <Action label="新規" compact icon="new" run={() => ed.open(true)} />
            <Action label="開く" icon="open" run={() => ed.open()} />
            <Action
              label="保存"
              icon="save"
              disabled={!ed.sources().length}
              run={() => ed.save()}
            />
            <Action
              label="WAV 書き出し"
              tone="primary"
              icon="export"
              disabled={!ed.clips().length}
              run={ed.exportWav}
            />
            <Action
              compact
              label="配色を切り替え"
              icon="theme"
              run={() =>
                setColorScheme(colorScheme() === "dark" ? "light" : "dark")
              }
            />
          </View>
          <View class="flex-row flex-1">
            <Library ed={ed} />
            <View class="flex-1 gap-4 px-6 py-4">
              <If when={ed.current()} else={<Welcome ed={ed} />}>
                <Waveform ed={ed} />
              </If>
              <Timeline ed={ed} />
            </View>
          </View>
          <View
            class={`h-9 flex-row px-4 items-center gap-4 border-t border-border ${over() ? "bg-accent" : "bg-background"}`}
          >
            <View class="flex-1">
              <Text
                style={{ numberOfLines: 1 }}
                class={
                  ed.error()
                    ? "text-xs text-destructive"
                    : "text-xs text-muted-foreground"
                }
              >
                {over()
                  ? "ドロップして読み込む"
                  : ed.busy() ||
                    ed.error() ||
                    ed.message() ||
                    "Space  試聴     Shift + Space  通して再生     Enter  追加     S  分割"}
              </Text>
            </View>
            <Hint text="WAV   /   48 kHz   /   16 bit   /   Stereo" />
          </View>
        </View>
      )}
    </Window>
  );
}
mount(App);
