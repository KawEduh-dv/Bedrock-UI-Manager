pub mod backup;
mod catalog;
pub mod crafting;
#[cfg(feature = "desktop")]
mod extended;
#[cfg(feature = "desktop")]
pub mod fonts;
pub mod form_capture;
pub mod game_debug_protocol;
pub mod home;
pub mod maintenance;
#[cfg(all(target_os = "android", feature = "mobile"))]
mod mobile;
#[cfg(any(all(target_os = "android", feature = "mobile"), test))]
mod mobile_documents;
#[cfg(all(feature = "desktop", windows))]
pub mod minecraft_window;
#[cfg(feature = "desktop")]
pub mod ore_ui;
pub mod pack_links;
pub mod packs;
#[cfg(feature = "desktop")]
pub mod service;
pub mod storage;
pub mod texture_document;
#[cfg(any(feature = "desktop", all(target_os = "android", feature = "mobile")))]
pub mod vanilla;
pub mod world_ui_source;
