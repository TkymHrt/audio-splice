import { Canvas, Path2D, Text, View, token } from "nsh";
import { Button } from "nsh/base";

export function ink(i: number) {
  return [
    token("track-a"),
    token("track-b"),
    token("track-c"),
    token("track-d"),
    token("track-e"),
  ][i % 5];
}

const paths = {
  logo: "M2 10v4 M7 6v12 M12 2v20 M17 8v8 M22 5v14",
  new: "M4 12h16M12 4v16",
  open: "M3 18V5h7l2 3h9v3M3 19l3-8h16l-3 8Z",
  save: "M4 3h13l4 4v14H4Z M8 3v6h8V3M8 21v-8h9v8",
  export: "M12 3v12M7 10l5 5 5-5M4 15v5h16v-5",
  undo: "M9 5l-6 6 6 6M3 11h11q7 0 7 8",
  redo: "M15 5l6 6-6 6M21 11h-11q-7 0-7 8",
  play: "M6 4l14 8-14 8Z",
  stop: "M5 5h14v14H5Z",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  fit: "M4 5v14M20 5v14M7 12h10M10 9l-3 3 3 3M14 9l3 3-3 3",
  cut: "M4 4l16 16M4 20L20 4M8 3v5H3M8 21v-5H3",
  split: "M12 3v18M8 7H3v10h5M16 7h5v10h-5",
  trim: "M6 3v15h15M3 6h15v15",
  copy: "M9 9h12v12H9ZM15 6V3H3v12h3",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7",
  up: "M5 15l7-7 7 7",
  down: "M5 9l7 7 7-7",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  theme: "M12 3a9 9 0 1 0 .01 0M12 3v18M15 5v14M18 8v8",
  layers: "M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5",
  music:
    "M9 17V6l11-3v12M9 9l11-3M9 17a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0M20 15a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0",
  check: "M4 12l5 5 11-11",
  close: "M6 6l12 12M18 6L6 18",
  grip: "M8 5h.1M16 5h.1M8 12h.1M16 12h.1M8 19h.1M16 19h.1",
};
type SymbolName = keyof typeof paths;

export function Icon(p: { name: SymbolName; color?: string; size?: number }) {
  return (
    <Canvas
      style={{ width: p.size ?? 17, height: p.size ?? 17 }}
      draw={(ctx, { width }) => {
        ctx.scale(width / 24, width / 24);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = p.name === "logo" || p.name === "grip" ? 3.5 : 2;
        ctx.strokeStyle = ctx.fillStyle = p.color ?? token("foreground");
        const path = new Path2D(paths[p.name]);
        if (p.name === "play" || p.name === "stop") ctx.fill(path);
        else ctx.stroke(path);
      }}
    />
  );
}

type ActionProps = {
  label: string;
  icon?: SymbolName;
  compact?: boolean;
  tone?: "primary" | "soft" | "outline" | "danger";
  disabled?: boolean;
  run: () => void;
  id?: string;
};
export function Action(p: ActionProps) {
  const color = () =>
    p.tone === "primary"
      ? token("primary-foreground")
      : p.tone === "soft"
        ? token("accent-foreground")
        : p.tone === "danger"
          ? token("destructive")
          : token("foreground");
  const fill = () =>
    p.tone === "primary"
      ? "bg-primary hover:opacity-90"
      : p.tone === "soft"
        ? "bg-accent hover:opacity-80"
        : p.tone === "outline"
          ? "border border-border hover:bg-muted"
          : "hover:bg-muted";
  return (
    <Button
      testID={p.id}
      accessibilityLabel={p.label}
      disabled={p.disabled}
      onPress={() => p.run()}
      class={`flex-row items-center justify-center rounded-md gap-2 h-8 transition-colors duration-100 motion-reduce:transition-none active:opacity-70 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-primary ${p.compact ? "w-8" : "px-3"} ${fill()}`}
    >
      <If when={p.icon}>{(icon) => <Icon name={icon()} color={color()} />}</If>
      <If when={!p.compact}>
        <Text class="text-sm font-medium" style={{ color: color() }}>
          {p.label}
        </Text>
      </If>
    </Button>
  );
}

export function Divider() {
  return <View class="h-5 w-px bg-border mx-1" />;
}
export function Hint(p: { text: string }) {
  return (
    <Text class="text-xs text-muted-foreground" style={{ numberOfLines: 1 }}>
      {p.text}
    </Text>
  );
}
