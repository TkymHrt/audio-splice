use super::audio::{RATE, Segment};
use std::fs::File;
use std::io::{BufWriter, Seek, Write};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

pub fn write(file: &mut File, parts: &[Segment], format: &str) -> Result<()> {
    let frames: u64 = parts.iter().map(|p| (p.samples().len() / 2) as u64).sum();
    let mut out = BufWriter::new(file);
    match format {
        "wav" if frames > (u64::from(u32::MAX) - 44) / 4 => {
            return Err("WAVのサイズは4 GiB未満にしてください".into());
        }
        "flac" if frames >= 1 << 36 => return Err("FLACに書き出すには音声が長すぎます".into()),
        "wav" => wav(&mut out, parts)?,
        "flac" => flac(&mut out, parts)?,
        "mp3" => mp3(&mut out, parts)?,
        _ => return Err("未対応の出力形式です".into()),
    }
    out.flush()?;
    Ok(())
}

fn wav(out: &mut (impl Write + Seek), parts: &[Segment]) -> Result<()> {
    let mut writer = hound::WavWriter::new(
        out,
        hound::WavSpec {
            channels: 2,
            sample_rate: RATE,
            bits_per_sample: 16,
            sample_format: hound::SampleFormat::Int,
        },
    )?;
    for part in parts {
        for &sample in part.samples() {
            writer.write_sample(sample)?;
        }
    }
    writer.finalize()?;
    Ok(())
}

fn chunks(parts: &[Segment]) -> impl Iterator<Item = &[i16]> {
    parts.iter().flat_map(|p| p.samples().chunks(8192))
}

fn flac(out: &mut (impl Write + Seek), parts: &[Segment]) -> Result<()> {
    let mut encoder = rusty_flac::Encoder::new(RATE, 2, 16)?;
    encoder.set_compression_level(5);
    out.write_all(&encoder.stream_info_placeholder().stream_header())?;
    let mut pcm = Vec::with_capacity(8192);
    for samples in chunks(parts) {
        pcm.clear();
        pcm.extend(samples.iter().copied().map(i32::from));
        encoder.push_interleaved(&pcm)?;
        for frame in encoder.take_frames() {
            out.write_all(&frame.data)?;
        }
    }
    let (tail, info) = encoder.finish_frames();
    for frame in tail {
        out.write_all(&frame.data)?;
    }
    out.rewind()?;
    out.write_all(&info.stream_header())?;
    Ok(())
}

fn mp3(out: &mut (impl Write + Seek), parts: &[Segment]) -> Result<()> {
    let mut encoder = rusty_mp3::Mp3Encoder::new(rusty_mp3::Mp3EncoderConfig {
        bitrate_kbps: 192,
        vbr_quality: None,
    });
    for samples in chunks(parts) {
        encoder.push_pcm_s16(samples, 2, RATE)?;
        drain_packets(out, &mut encoder)?;
    }
    encoder.finish();
    drain_packets(out, &mut encoder)?;
    let tag = encoder
        .lame_tag_frame()
        .ok_or("MP3の再生時間を記録できません")?;
    out.rewind()?;
    out.write_all(tag)?;
    Ok(())
}

fn drain_packets(out: &mut impl Write, encoder: &mut rusty_mp3::Mp3Encoder) -> Result<()> {
    loop {
        match encoder.next_packet() {
            Ok(packet) => out.write_all(&packet)?,
            Err(rusty_mp3::Error::Again | rusty_mp3::Error::Eof) => return Ok(()),
            Err(e) => return Err(e.into()),
        }
    }
}
