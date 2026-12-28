use super::*;

#[test]
#[ignore = "requires files produced by scripts/formats.ps1"]
fn compressed_inputs() {
    let folder = std::env::var("AUDIO_SPLICE_FIXTURES").unwrap();
    for ext in ["mp3", "flac", "m4a", "aac", "ogg"] {
        let path = Path::new(&folder).join(format!("sample.{ext}"));
        let track = decode(path.to_str().unwrap().to_owned()).unwrap();
        assert!(
            (12000..=20000).contains(&track.info.frames),
            "{ext} duration"
        );
        assert!(track.pcm.iter().any(|sample| *sample != 0), "{ext} samples");
    }
}

fn fixture(folder: &Path, name: &str, rate: u32, values: &[i16]) -> String {
    let path = folder.join(name);
    let mut out = hound::WavWriter::create(
        &path,
        hound::WavSpec {
            channels: 1,
            sample_rate: rate,
            bits_per_sample: 16,
            sample_format: hound::SampleFormat::Int,
        },
    )
    .unwrap();
    for v in values {
        out.write_sample(*v).unwrap();
    }
    out.finalize().unwrap();
    path.to_str().unwrap().to_owned()
}

#[test]
fn joins_nonadjacent_audio_and_reopens_without_changing_samples() {
    let tmp = tempfile::tempdir().unwrap();
    let first = fixture(tmp.path(), "声.wav", 48000, &[21, 22, 23, 24, 25]);
    let second = fixture(tmp.path(), "b.wav", 24000, &[70, 70]);
    let bank = vec![decode(first.clone()).unwrap(), decode(second).unwrap()];
    let clips = vec![
        Clip {
            source: 0,
            start: 3,
            end: 5,
        },
        Clip {
            source: 1,
            start: 0,
            end: 4,
        },
        Clip {
            source: 0,
            start: 0,
            end: 1,
        },
    ];
    let project = tmp.path().join("test.splice");
    save(&project, &bank, &clips).unwrap();
    let (restored, clips) = load(&project).unwrap();
    let output = tmp.path().join("result.wav");
    export(&output, &restored, &clips).unwrap();
    let mut file = hound::WavReader::open(output).unwrap();
    assert_eq!(file.spec().channels, 2);
    assert_eq!(file.spec().sample_rate, 48000);
    assert_eq!(
        file.samples::<i16>()
            .map(Result::unwrap)
            .collect::<Vec<_>>(),
        [24, 24, 25, 25, 70, 70, 70, 70, 70, 70, 70, 70, 21, 21]
    );
    assert!(export(Path::new(&first), &bank, &clips).is_err());
    assert_eq!(hound::WavReader::open(first).unwrap().duration(), 5);
    fixture(tmp.path(), "声.wav", 48000, &[1, 2, 3, 4, 5]);
    assert!(load(&project).is_err());
}

#[test]
fn invalid_cut_keeps_previous_output() {
    let tmp = tempfile::tempdir().unwrap();
    let path = tmp.path().join("old.wav");
    std::fs::write(&path, b"keep").unwrap();
    let bank = vec![decode(fixture(tmp.path(), "src.wav", 48000, &[1, 2])).unwrap()];
    for clip in [
        Clip {
            source: 0,
            start: 0,
            end: 3,
        },
        Clip {
            source: 0,
            start: 1,
            end: 1,
        },
        Clip {
            source: 1,
            start: 0,
            end: 1,
        },
    ] {
        assert!(export(&path, &bank, &[clip]).is_err());
    }
    assert_eq!(std::fs::read(&path).unwrap(), b"keep");
}
