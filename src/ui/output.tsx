import { Text, View } from "nsh";
import { Select } from "nsh/base";
import { type Editor, outputFormats } from "../editor";
import { Action, Hint, Icon } from "./controls";

export function ExportControls(props: { ed: Editor }) {
  const ed = props.ed;
  return (
    <View class="flex-row items-center gap-1">
      <Select
        testID="output-format"
        accessibilityLabel="出力形式"
        items={outputFormats}
        value={ed.output().value}
        disabled={!!ed.busy()}
        onChange={({ value }) => {
          const selected = outputFormats.find((f) => f.value === value);
          if (selected) ed.output.set(selected);
        }}
        align="end"
        offset={4}
        cover={false}
        popupClass="bg-card rounded-lg border border-border p-1 shadow-lg transition-opacity duration-100 motion-reduce:transition-none"
        popupStyle={{ minWidth: 184 }}
        popupStartingClass="opacity-0"
        itemClass="h-9 px-3 rounded-md selected:bg-accent focus:bg-muted"
        trigger={
          <View class="w-24 h-8 px-3 flex-row gap-2 items-center justify-between border border-border rounded-md hover:bg-muted active:opacity-70 transition-colors duration-100 motion-reduce:transition-none">
            <Text class="text-sm font-medium text-foreground">
              {ed.output().title}
            </Text>
            <Icon name="down" size={14} />
          </View>
        }
        renderItem={(item) => (
          <View class="flex-row items-center gap-2 flex-1">
            <View class="w-4">
              <If when={ed.output().value === item.value}>
                <Icon name="check" size={16} />
              </If>
            </View>
            <Text class="flex-1 text-sm font-medium text-foreground">
              {item.title}
            </Text>
            <Hint text={outputFormats[item.index].detail} />
          </View>
        )}
      />
      <Action
        label="書き出し"
        tone="primary"
        icon="export"
        disabled={!ed.clips().length || !!ed.busy()}
        run={ed.exportAudio}
      />
    </View>
  );
}
