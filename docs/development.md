# 開発と動作確認

## Windowsで起動する

Windows x64 で [NSH 0.11.1](https://github.com/longbridge/nsh/releases/tag/v0.11.1)、Rust の MSVC ツールチェーン、Visual Studio の C++ ビルドツールと Windows SDK を使います。NSH の配布ファイルを展開したら、`bin` と `runtime` を同じフォルダーに置いたまま `bin` にパスを通してください。

```powershell
git clone https://github.com/TkymHrt/audio-splice.git
Set-Location audio-splice
nsh --version
cargo --version
nsh check
nsh run
```

初回はRustの依存関係をダウンロードしてコンパイルします。開発用の型定義はNSHが `.nsh/types` に生成します。

## テストする

プロジェクトのルートで実行します。編集ロジックのテストにはNode.js 24を使います。

```powershell
node --test tests/edit.mjs
cargo test --locked --manifest-path ext/audio-splice-native/Cargo.toml
nsh test
```

`scripts/formats.ps1` はPowerShell 7とFFmpegを使う追加テストです。生成したノイズをMP3、FLAC、M4A、AAC、Oggに変換し、各ファイルの読み込みと長さを確認します。

```powershell
./scripts/formats.ps1
```

画面で編集を試すときは、次のコマンドで長さとサンプルレートの異なるWAVを3本作れます。生成先は `.audit/fixtures` です。

```powershell
node scripts/fixtures.mjs
```

## 配布用ZIPを作る

```powershell
nsh package --target windows --out dist
```

ZIPを別のフォルダーに展開して起動します。テスト用の録音を複数読み込み、離れた区間を選んで順番を変えます。プロジェクトの保存前と開き直したあとで同じ内容を書き出し、次のコマンドで両方のWAVのハッシュが一致するか確認します。

```powershell
Get-FileHash before.wav, after.wav
```

## 実装の構成

[NSHのMixedテンプレート](https://github.com/longbridge/nsh) を使っています。TSXは編集状態を管理し、Rustのモジュールが音声とファイルを扱います。

| ファイル | 処理 |
| --- | --- |
| [App.tsx](../App.tsx) | ウィンドウ、ファイルのドロップ、プロジェクト操作 |
| [src/ui](../src/ui) | 波形、素材一覧、書き出し順、共通の操作部品 |
| [src/edit.ts](../src/edit.ts) | 区間の計算、並べ替え、操作履歴 |
| [src/editor.ts](../src/editor.ts) | 選択、試聴、保存、ショートカット |
| [ext/audio-splice-native/src](../ext/audio-splice-native/src) | デコード、波形の集計、再生、プロジェクトの検査 |
| [encode.rs](../ext/audio-splice-native/src/encode.rs) | WAV（hound）、FLAC（rusty_flac）、MP3（rusty_mp3）の書き出し |

音声は読み込み時に48 kHz、16 bit、ステレオのPCMに変換し、メモリに保持します。各クリップは元音声の番号と開始・終了フレームを参照します。開始フレームを含み、終了フレームを含みません。試聴と書き出しで同じ区間を参照するため、分割してそのままつなぎ直しても境界のフレームは重複しません。

書き出す前に、選んだ形式と保存先の拡張子が一致することを確認します。クリップの境界をまたいで同じエンコーダーに音声を渡し、処理が完了してから一時ファイルを保存先に移します。MP3は192 kbps固定です。出力形式はアプリの起動時にWAVに戻ります。

`.splice` はバージョン番号を持つJSONです。各録音の絶対パス、ファイル名、フレーム数、変換後のPCMのCRC32とクリップの配列を保存します。読み込み時に元音声を照合し、すべての区間を検査してから編集中のプロジェクトを置き換えます。

## NSHの資料

画面を変更する前に [DESIGN.md](../DESIGN.md) と [公式ドキュメント](https://nsh.dev/) を参照してください。RustからTSXへの型の公開方法は [rust-exports](https://github.com/longbridge/nsh/tree/v0.11.1/examples/rust-exports)、ジェスチャーと描画は [gallery](https://github.com/longbridge/nsh/tree/v0.11.1/examples/gallery) で確認できます。

コーディングエージェントを使う場合は、公式の [nsh](https://github.com/longbridge/nsh/tree/main/skills/nsh) と [nsh-design-guides](https://github.com/longbridge/nsh/tree/main/skills/nsh-design-guides) の各フォルダーを `.agents/skills` に置いてください。
