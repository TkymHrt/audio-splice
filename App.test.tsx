import { expect, open, test } from "nsh/test";

test("defaults to WAV and shows the quality of the selected output format", async () => {
  const app = await open("./App.tsx", { width: 1180, height: 820 });
  expect(app.texts()).toContain("音声ファイルをドロップ");
  expect(app.texts()).toContain("書き出し");
  expect(app.texts()).toContain("WAV   /   48 kHz   /   16 bit   /   Stereo");
  await app.press("output-format");
  await app.press("MP3");
  expect(app.texts()).toContain("MP3   /   48 kHz   /   192 kbps   /   Stereo");
  await app.press("output-format");
  await app.press("FLAC");
  expect(app.texts()).toContain("FLAC   /   48 kHz   /   16 bit   /   Stereo");
});

test("combines recordings, trims a range, splits and removes a selection", async () => {
  const dialogs: unknown[] = [];
  const app = await open("./App.tsx", {
    width: 1180,
    height: 820,
    platform: "windows",
    modules: {
      "nsh/desktop": {
        "FileDialog.saveFile": (options) => {
          dialogs.push(options);
          return null;
        },
      },
      "audio-splice-native": {
        "Audio.importFiles": async () =>
          ["voice.wav", "ambient.wav"].map((name) => ({
            name,
            path: name,
            frames: 480000,
            checksum: 0,
          })),
        "Audio.peaks": [0.1, 0.7, 0.2],
      },
    },
  });
  await app.dropFiles("workspace", [
    "file:///C:/voice.wav",
    "file:///C:/ambient.wav",
  ]);
  await app.waitFor("wave");
  await app.press("すべて順に追加");
  expect(app.texts()).toContain("00:20.000");
  await app.press("output-format");
  await app.press("MP3");
  await app.keyboard.press("mod+e");
  expect(dialogs[0]).toMatchObject({
    fileName: "無題のプロジェクト.mp3",
    filters: [{ name: "MP3", extensions: ["mp3"] }],
  });
  await app.press("output-format");
  await app.press("FLAC");
  await app.press("書き出し");
  expect(dialogs[1]).toMatchObject({
    fileName: "無題のプロジェクト.flac",
    filters: [{ name: "FLAC", extensions: ["flac"] }],
  });
  expect(app.texts()).toContain("00:20.000");
  await app.press("clip-0");
  await app.drag("wave", { x: 160 });
  await app.press("トリミング");
  expect(app.texts()).not.toContain("00:20.000");
  await app.press("元に戻す");
  expect(app.texts()).toContain("00:20.000");
  await app.touch([
    { id: 1, actions: [{ type: "down", target: "wave" }, { type: "up" }] },
  ]);
  await app.press("分割");
  expect(app.texts()).toContain("3 クリップ");
  await app.press("削除");
  expect(app.texts()).toContain("1 クリップ");
  await app.keyboard.press("mod+z");
  expect(app.texts()).toContain("3 クリップ");
  await app.press("clip-2");
  await app.press("上へ");
  await app.press("複製");
  expect(app.texts()).toContain("00:30.000");
});
