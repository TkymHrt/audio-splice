$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$directory = Join-Path $root '.audit/fixtures'
node (Join-Path $PSScriptRoot 'fixtures.mjs') $directory
if ($LASTEXITCODE) { throw 'Fixture generation failed' }
foreach ($extension in 'mp3', 'flac', 'm4a', 'aac', 'ogg') {
    ffmpeg -hide_banner -loglevel error -i "$directory/会場の音.wav" -t 0.3 -ar 44100 -ac 2 -y "$directory/sample.$extension"
    if ($LASTEXITCODE) { throw "Encoding failed for $extension" }
}
$env:AUDIO_SPLICE_FIXTURES = $directory
cargo test --locked --manifest-path "$root/ext/audio-splice-native/Cargo.toml" compressed_inputs -- --ignored
if ($LASTEXITCODE) { throw 'Decoding failed' }
