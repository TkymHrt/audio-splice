use super::{Clip, Recording, audio::*};
use serde::{Deserialize, Serialize};
use std::{
    fs::{self, File},
    io::{BufWriter, Write},
    path::Path,
    sync::Arc,
};
use tempfile::NamedTempFile;

#[derive(Serialize, Deserialize)]
struct Project {
    version: u32,
    sources: Vec<Recording>,
    clips: Vec<Clip>,
}

type Loaded = (Vec<Arc<Track>>, Vec<Clip>);

pub fn load(path: &Path) -> Result<Loaded, String> {
    let file = File::open(path).map_err(|e| e.to_string())?;
    if file.metadata().map_err(|e| e.to_string())?.len() > 16 * 1024 * 1024 {
        return Err("プロジェクトが大きすぎます".into());
    }
    let p: Project = serde_json::from_reader(std::io::BufReader::new(file))
        .map_err(|_| "プロジェクトの形式が正しくありません")?;
    if p.version != 1 {
        return Err("未対応のプロジェクトです".into());
    }
    let mut bank = Vec::new();
    for original in p.sources {
        let path = Path::new(&original.path);
        if !path.is_absolute() || original.path.starts_with(['\\', '/']) && cfg!(windows) {
            return Err("元音声にはローカルの絶対パスを指定してください".into());
        }
        let track = decode(original.path)?;
        if track.info.checksum != original.checksum || track.info.frames != original.frames {
            return Err(format!("元音声が変更されています。{}", track.info.name));
        }
        bank.push(track);
    }
    sequence(&bank, &p.clips)?;
    Ok((bank, p.clips))
}

fn write_file(
    path: &Path,
    bank: &[Arc<Track>],
    extension: &str,
    write: impl FnOnce(&mut File) -> Result<(), String>,
) -> Result<(), String> {
    if !path
        .extension()
        .is_some_and(|s| s.eq_ignore_ascii_case(extension))
    {
        return Err(format!("拡張子を .{extension} にしてください"));
    }
    if let Ok(dst) = fs::canonicalize(path) {
        for track in bank {
            if fs::canonicalize(&track.info.path).is_ok_and(|src| src == dst) {
                return Err("元音声と異なるファイル名を指定してください".into());
            }
        }
    }
    let mut tmp = NamedTempFile::new_in(path.parent().ok_or("保存先がありません")?)
        .map_err(|e| e.to_string())?;
    write(tmp.as_file_mut())?;
    tmp.as_file().sync_all().map_err(|e| e.to_string())?;
    tmp.persist(path).map_err(|e| e.to_string())?;
    Ok(())
}

pub fn save(path: &Path, bank: &[Arc<Track>], clips: &[Clip]) -> Result<(), String> {
    sequence(bank, clips)?;
    let p = Project {
        version: 1,
        sources: bank.iter().map(|t| t.info.clone()).collect(),
        clips: clips.to_vec(),
    };
    let data = serde_json::to_vec_pretty(&p).map_err(|e| e.to_string())?;
    if data.len() > 16 * 1024 * 1024 {
        return Err("プロジェクトが大きすぎます".into());
    }
    write_file(path, bank, "splice", |out| {
        out.write_all(&data).map_err(|e| e.to_string())
    })
}

pub fn export(path: &Path, bank: &[Arc<Track>], clips: &[Clip]) -> Result<(), String> {
    let parts = sequence(bank, clips)?;
    let size = parts
        .iter()
        .map(|part| part.samples().len() as u64 * 2)
        .sum::<u64>();
    if size == 0 || size > u64::from(u32::MAX) - 44 {
        return Err("WAVの長さは0秒より長く4 GiB未満にしてください".into());
    }
    write_file(path, bank, "wav", move |file| {
        let mut writer = hound::WavWriter::new(
            BufWriter::new(file),
            hound::WavSpec {
                channels: 2,
                sample_rate: RATE,
                bits_per_sample: 16,
                sample_format: hound::SampleFormat::Int,
            },
        )
        .map_err(|e| e.to_string())?;
        for part in parts {
            for s in part.samples() {
                writer.write_sample(*s).map_err(|e| e.to_string())?
            }
        }
        writer.finalize().map_err(|e| e.to_string())
    })
}
