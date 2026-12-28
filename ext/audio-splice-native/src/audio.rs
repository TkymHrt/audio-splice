use super::{Clip, Recording};
use std::{fs::File, io::ErrorKind, path::Path, sync::Arc};
use symphonia::core::{audio::SampleBuffer, errors::Error, io::MediaSourceStream, probe::Hint};
use symphonia::default::{get_codecs, get_probe};

pub const RATE: u32 = 48000;
const BLOCK: usize = 256;

pub struct Track {
    pub info: Recording,
    pub pcm: Vec<i16>,
    peaks: Vec<u16>,
}

fn peak(data: &[i16]) -> u16 {
    data.iter()
        .map(|s| s.unsigned_abs())
        .max()
        .unwrap_or_default()
}

impl Track {
    pub fn waveform(&self, start: usize, end: usize, bins: usize) -> Vec<f64> {
        let length = end - start;
        (0..bins)
            .map(|i| {
                let a = start + i * length / bins;
                let b = (start + (i + 1) * length / bins).max(a + 1);
                let first = a.div_ceil(BLOCK);
                let last = b / BLOCK;
                let v = if first >= last {
                    peak(&self.pcm[a * 2..b * 2])
                } else {
                    peak(&self.pcm[a * 2..first * BLOCK * 2])
                        .max(*self.peaks[first..last].iter().max().unwrap())
                        .max(peak(&self.pcm[last * BLOCK * 2..b * 2]))
                };
                f64::from(v) / 32768.0
            })
            .collect()
    }
}

pub fn decode(path: String) -> Result<Arc<Track>, String> {
    let name = Path::new(&path)
        .file_name()
        .ok_or("ファイル名がありません")?
        .to_string_lossy()
        .into_owned();
    let pcm = read_audio(&path).map_err(|reason| format!("{name} を読み込めません。{reason}"))?;
    let frames = u32::try_from(pcm.len() / 2).map_err(|_| "音声が長すぎます")?;
    if frames == 0 {
        return Err(format!("{name} に音声がありません"));
    }
    let peaks = pcm.chunks(BLOCK * 2).map(peak).collect();
    let mut hash = crc32fast::Hasher::new();
    for chunk in pcm.chunks(2048) {
        let mut bytes = [0; 4096];
        for (s, b) in chunk.iter().zip(bytes.as_chunks_mut::<2>().0) {
            b.copy_from_slice(&s.to_le_bytes())
        }
        hash.update(&bytes[..chunk.len() * 2]);
    }
    let info = Recording {
        path,
        name,
        frames,
        checksum: hash.finalize(),
    };
    Ok(Arc::new(Track { pcm, peaks, info }))
}

fn read_audio(path: &str) -> Result<Vec<i16>, Box<dyn std::error::Error>> {
    let file = File::open(path)?;
    if !file.metadata()?.is_file() {
        return Err("通常のファイルを選んでください".into());
    }
    let input = MediaSourceStream::new(Box::new(file), Default::default());
    let mut hint = Hint::new();
    if let Some(ext) = Path::new(path).extension().and_then(|s| s.to_str()) {
        hint.with_extension(ext);
    }
    let mut format = get_probe()
        .format(
            &hint,
            input,
            &symphonia::core::formats::FormatOptions {
                enable_gapless: true,
                ..Default::default()
            },
            &Default::default(),
        )?
        .format;
    let track = format.default_track().ok_or("音声トラックがありません")?;
    let mut decoder = get_codecs().make(&track.codec_params, &Default::default())?;
    let id = track.id;
    let mut pcm = Vec::new();
    let mut previous = [0i16; 2];
    let mut input_frames = 0u64;
    let mut rate = None;
    loop {
        let packet = match format.next_packet() {
            Ok(packet) => packet,
            Err(Error::IoError(e)) if e.kind() == ErrorKind::UnexpectedEof => break,
            Err(e) => return Err(e.into()),
        };
        if packet.track_id() != id {
            continue;
        }
        let data = decoder.decode(&packet)?;
        let spec = *data.spec();
        let channels = spec.channels.count();
        if !(1..=2).contains(&channels)
            || !(1..=768000).contains(&spec.rate)
            || *rate.get_or_insert(spec.rate) != spec.rate
        {
            return Err("固定サンプルレートのモノラルまたはステレオ音声を選んでください".into());
        }
        let mut buf = SampleBuffer::<i16>::new(data.capacity() as u64, spec);
        buf.copy_interleaved_ref(data);
        let hz = u64::from(spec.rate);
        let target = u64::from(RATE);
        for pair in buf.samples().chunks_exact(channels) {
            let next = [pair[0], pair[channels - 1]];
            let timestamp = input_frames * target;
            while (pcm.len() / 2) as u64 * hz <= timestamp {
                let delta = timestamp - (pcm.len() / 2) as u64 * hz;
                for c in 0..2 {
                    let s = i64::from(next[c]);
                    let diff = i64::from(previous[c]) - s;
                    pcm.push((s + diff * delta as i64 / i64::from(RATE)) as i16);
                }
            }
            previous = next;
            input_frames += 1;
        }
    }
    if let Some(hz) = rate {
        let length = (input_frames * u64::from(RATE)).div_ceil(u64::from(hz));
        while ((pcm.len() / 2) as u64) < length {
            pcm.extend(previous);
        }
    }
    Ok(pcm)
}

#[derive(Clone)]
pub struct Segment {
    pub track: Arc<Track>,
    pub clip: Clip,
}

impl Segment {
    pub fn samples(&self) -> &[i16] {
        &self.track.pcm[self.clip.start as usize * 2..self.clip.end as usize * 2]
    }
}

pub fn sequence(bank: &[Arc<Track>], clips: &[Clip]) -> Result<Vec<Segment>, String> {
    clips
        .iter()
        .map(|clip| {
            let track = bank
                .get(clip.source as usize)
                .ok_or("元音声が見つかりません")?;
            if clip.start >= clip.end || clip.end > track.info.frames {
                return Err("区間が元音声の範囲外です".into());
            }
            Ok(Segment {
                track: track.clone(),
                clip: clip.clone(),
            })
        })
        .collect()
}
