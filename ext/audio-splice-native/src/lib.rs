use nsh_core::prelude::*;
use serde::{Deserialize, Serialize};
mod audio;
mod editor;
mod encode;
mod playback;
mod project;
#[cfg(test)]
use {
    audio::decode,
    project::{export, load, save},
    std::path::Path,
};
#[cfg(test)]
mod tests;

#[derive(Debug, Clone, PartialEq, JsObject, Serialize, Deserialize)]
pub struct Recording {
    pub name: String,
    pub path: String,
    pub frames: u32,
    pub checksum: u32,
}

#[derive(Debug, Clone, PartialEq, JsObject, Serialize, Deserialize)]
pub struct Clip {
    pub source: u32,
    pub start: u32,
    pub end: u32,
}
#[native_module("audio-splice-native")]
fn native(registry: &mut Registry) {
    registry.module::<editor::Audio>();
}
