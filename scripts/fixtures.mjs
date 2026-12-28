import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const folder = process.argv[2] ?? ".audit/fixtures";
mkdirSync(folder, { recursive: true });
for (const [index, name] of [
  "インタビュー",
  "会場の音",
  "ナレーション",
].entries()) {
  const rate = [44100, 24000, 48000][index];
  const frames = rate * [12, 8, 15][index];
  const wav = Buffer.alloc(44 + frames * 2);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(frames * 2, 40);
  let seed = 123 + index;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let level = 0,
    target = 0,
    filtered = 0;
  for (let i = 0; i < frames; i++) {
    if (i % Math.floor(rate / 8) === 0) target = noise() ** 2;
    if (i % Math.floor(rate * 2.3) < rate * 0.32) target = 0.035;
    level += (target - level) * 0.003;
    filtered += (2 * noise() - 1 - filtered) * 0.25;
    wav.writeInt16LE(Math.round(filtered * level * 26000), 44 + 2 * i);
  }
  writeFileSync(join(folder, name + ".wav"), wav);
}
