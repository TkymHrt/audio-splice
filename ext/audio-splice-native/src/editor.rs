use super::{Clip, Recording, audio::*, playback, project};
use nsh_core::prelude::*;
use std::{cell::RefCell, path::Path, sync::Arc};

thread_local! {
    static BANK: RefCell<Vec<Arc<Track>>> = const {RefCell::new(Vec::new())};
}

#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct Session {
    pub sources: Vec<Recording>,
    pub clips: Vec<Clip>,
}

/// Local recordings for the open project. All clip positions count 48 kHz stereo frames.
#[module]
pub struct Audio;

#[module]
impl Audio {
    /// Appends in input order. A failed batch leaves the existing library intact.
    pub async fn import_files(paths: Vec<String>) -> Result<Vec<Recording>, String> {
        let added = blocking(move || paths.into_iter().map(decode).collect::<Result<Vec<_>, _>>())
            .await
            .map_err(|e| e.to_string())??;
        let sources = added.iter().map(|t| t.info.clone()).collect();
        BANK.with_borrow_mut(|bank| bank.extend(added));
        Ok(sources)
    }

    /// Replaces the library only after every recording and clip has been checked.
    pub async fn open(path: String) -> Result<Session, String> {
        let (bank, clips) = blocking(move || project::load(Path::new(&path)))
            .await
            .map_err(|e| e.to_string())??;
        let sources = bank.iter().map(|t| t.info.clone()).collect();
        BANK.set(bank);
        Ok(Session { sources, clips })
    }

    /// Stops playback and releases recordings, invalidating all source indices.
    pub fn clear() {
        playback::stop();
        BANK.set(Vec::new());
    }

    /// Saves references to the original recordings and the ordered clip list.
    pub async fn save(path: String, clips: Vec<Clip>) -> Result<(), String> {
        let bank = BANK.with_borrow(Clone::clone);
        blocking(move || project::save(Path::new(&path), &bank, &clips))
            .await
            .map_err(|e| e.to_string())?
    }

    /// Writes the ordered clips as WAV, FLAC or MP3 without modifying any source.
    pub async fn export_audio(
        path: String,
        clips: Vec<Clip>,
        format: String,
    ) -> Result<(), String> {
        let bank = BANK.with_borrow(Clone::clone);
        blocking(move || project::export(Path::new(&path), &bank, &clips, &format))
            .await
            .map_err(|e| e.to_string())?
    }

    /// Returns normalized absolute peaks across both channels, up to 8192 bins.
    pub fn peaks(clip: Clip, bins: u32) -> Result<Vec<f64>, String> {
        BANK.with_borrow(|bank| {
            let segments = sequence(bank, std::slice::from_ref(&clip))?;
            Ok(segments[0].track.waveform(
                clip.start as usize,
                clip.end as usize,
                bins.clamp(1, 8192) as usize,
            ))
        })
    }

    /// Replaces any current preview with these clips in order.
    pub fn play(clips: Vec<Clip>) -> Result<(), String> {
        let parts = BANK.with_borrow(|bank| sequence(bank, &clips))?;
        playback::play(parts)
    }

    /// Seconds into the entire preview, or -1 when idle.
    pub fn position() -> f64 {
        playback::position()
    }

    /// Releases the playback device, including after natural completion.
    pub fn stop() {
        playback::stop()
    }
}
