<div align="center">
  <img src="icon.svg" width="80" alt="">
  <h1>Audio Splice</h1>
  <p>録音から必要な部分を切り出し、好きな順に並べて、WAV・FLAC・MP3のいずれかで1本にまとめられます。</p>
  <p>
    <a href="https://github.com/TkymHrt/audio-splice/releases/latest"><strong>Windows 版をダウンロード</strong></a> ·
    <a href="docs/guide.md">操作ガイド</a> ·
    <a href="docs/development.md">開発とテスト</a>
  </p>
</div>

![元音声、選択した波形、書き出し順を並べた Audio Splice の編集画面](docs/editor.png)

Audio Splice は Windows 向けの音声編集アプリです。左の一覧で録音を選び、右上の波形から必要な区間を切り出します。右下の色の帯を見ると、どの録音をどの順番で、どれだけ使うかが分かります。

## 起動する

[Releases](https://github.com/TkymHrt/audio-splice/releases/latest) から Windows x64 用のZIPをダウンロードします。フォルダーごと展開し、`Audio Splice.exe` を起動してください。音声の読み込みから書き出しまで、すべてPC上で処理します。

## 最初の1本を書き出す

1. 音声ファイルをウィンドウにドロップします。
2. 波形をドラッグして範囲を選び、Space で試聴します。同じ録音から離れた区間も選ぶには、Ctrl を押しながら次の範囲をドラッグします。
3. Enter を押すと、選んだ区間が「書き出し順」に加わります。順番を変えるには行をドラッグします。
4. 「通して再生」で仕上がりを確認します。右上の「WAV」を押して形式を選び、「書き出し」を押します。WAVのままなら、直接「書き出し」を押せます。

複数の録音をそのままつなぐときは、読み込んだあとに「すべて順に追加」を押して手順4に進みます。

## ファイル形式

| 用途 | 形式 |
| --- | --- |
| 読み込み | WAV、MP3、FLAC、M4A、AAC、Ogg Vorbis。モノラルまたはステレオ |
| 編集の保存 | `.splice`。元音声の場所、各区間の開始・終了位置、再生順を記録 |
| 書き出し | WAV（16 bit PCM、4 GiB未満）、FLAC（16 bit、可逆圧縮）、MP3（192 kbps）。すべて48 kHz、ステレオ |

編集しても元の録音はそのまま残ります。作業を再開するときは、保存した `.splice` ファイルを「開く」で選んでください。プロジェクトには音声データが含まれないため、元ファイルは同じ場所に保管してください。

[分割・トリミングとショートカットの一覧](docs/guide.md) · [NSH Mixed でのビルド手順](docs/development.md)
