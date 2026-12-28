use super::audio::{RATE, Segment};
use rodio::{OutputStream, Sink, Source};
use std::{cell::RefCell, collections::VecDeque, time::Duration};

struct AudioQueue {
    clips: VecDeque<Segment>,
    offset: usize,
}

impl Iterator for AudioQueue {
    type Item = i16;
    fn next(&mut self) -> Option<i16> {
        let data = self.clips.front()?.samples();
        let value = data[self.offset];
        self.offset += 1;
        if self.offset == data.len() {
            self.offset = 0;
            self.clips.pop_front();
        }
        Some(value)
    }
}

impl Source for AudioQueue {
    fn current_frame_len(&self) -> Option<usize> {
        None
    }
    fn channels(&self) -> u16 {
        2
    }
    fn sample_rate(&self) -> u32 {
        RATE
    }
    fn total_duration(&self) -> Option<Duration> {
        None
    }
}

thread_local! {
    static PLAYER:RefCell<Option<(Sink,OutputStream)>>=const {RefCell::new(None)};
}

pub fn play(parts: Vec<Segment>) -> Result<(), String> {
    stop();
    let (stream, handle) =
        OutputStream::try_default().map_err(|e| format!("再生デバイスを確認してください。{e}"))?;
    let sink = Sink::try_new(&handle).map_err(|e| e.to_string())?;
    sink.append(AudioQueue {
        clips: parts.into(),
        offset: 0,
    });
    PLAYER.set(Some((sink, stream)));
    Ok(())
}

pub fn position() -> f64 {
    PLAYER.with_borrow(|player| match player {
        Some((sink, _)) if !sink.empty() => sink.get_pos().as_secs_f64(),
        _ => -1.0,
    })
}

pub fn stop() {
    PLAYER.set(None);
}
