use base64::Engine;
use serde::Serialize;
use std::{mem, path::Path};
use windows_capture::{
    capture::{Context, GraphicsCaptureApiHandler},
    encoder::ImageFormat,
    frame::Frame,
    graphics_capture_api::InternalCaptureControl,
    settings::{
        ColorFormat, CursorCaptureSettings, DirtyRegionSettings, DrawBorderSettings,
        MinimumUpdateIntervalSettings, SecondaryWindowSettings, Settings,
    },
    window::Window,
};
use windows_sys::Win32::{
    Foundation::{CloseHandle, HWND, LPARAM, POINT, RECT},
    Graphics::{
        Dwm::{DwmGetWindowAttribute, DWMWA_EXTENDED_FRAME_BOUNDS},
        Gdi::ClientToScreen,
    },
    System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION,
    },
    UI::{
        HiDpi::GetDpiForWindow,
        WindowsAndMessaging::{
            EnumWindows, GetClientRect, GetWindowTextW, GetWindowThreadProcessId, IsIconic,
            IsWindowVisible,
        },
    },
};

#[derive(Serialize)]
pub struct GameWindow {
    #[serde(rename = "windowId")]
    window_id: String,
    title: String,
    width: i32,
    height: i32,
    dpi: u32,
    minimized: bool,
}

fn parse_window_id(window_id: &str) -> crate::storage::Result<HWND> {
    let raw = window_id
        .strip_prefix("0x")
        .ok_or("Identificador da janela inválido.")?;
    let value = usize::from_str_radix(raw, 16).map_err(|_| "Identificador da janela inválido.")?;
    if value == 0 {
        return Err("Identificador da janela inválido.".into());
    }
    Ok(value as HWND)
}

fn is_bedrock(pid: u32) -> bool {
    let mut image = [0u16; 1024];
    let mut length = image.len() as u32;
    // Query only the executable name. No handle to the game's memory is requested.
    let handle = unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid) };
    if handle.is_null() {
        return false;
    }
    let found = unsafe { QueryFullProcessImageNameW(handle, 0, image.as_mut_ptr(), &mut length) };
    unsafe { CloseHandle(handle) };
    if found == 0 {
        return false;
    }
    let image = String::from_utf16_lossy(&image[..length as usize]);
    Path::new(&image)
        .file_name()
        .and_then(|name| name.to_str())
        .is_some_and(|name| name.eq_ignore_ascii_case("Minecraft.Windows.exe"))
}

unsafe extern "system" fn inspect(window: HWND, data: LPARAM) -> i32 {
    if unsafe { IsWindowVisible(window) == 0 } {
        return 1;
    }
    let mut title = [0u16; 256];
    let length = unsafe { GetWindowTextW(window, title.as_mut_ptr(), title.len() as i32) };
    if length == 0 {
        return 1;
    }
    let mut pid = 0;
    unsafe { GetWindowThreadProcessId(window, &mut pid) };
    if !is_bedrock(pid) {
        return 1;
    }
    let mut area: RECT = unsafe { mem::zeroed() };
    let minimized = unsafe { IsIconic(window) != 0 };
    if unsafe { GetClientRect(window, &mut area) } != 0
        && (minimized || (area.right >= 64 && area.bottom >= 64))
    {
        // EnumWindows owns the synchronous borrow until it returns.
        let rows = unsafe { &mut *(data as *mut Vec<GameWindow>) };
        rows.push(GameWindow {
            window_id: format!("0x{:x}", window as usize),
            title: String::from_utf16_lossy(&title[..length as usize]),
            width: area.right,
            height: area.bottom,
            dpi: unsafe { GetDpiForWindow(window) },
            minimized,
        });
    }
    1
}

struct OneFrameCapture {
    path: std::path::PathBuf,
    window: usize,
}

fn client_crop_rectangle(
    frame: [i32; 4],
    client: [i32; 4],
    size: (u32, u32),
) -> crate::storage::Result<[u32; 4]> {
    let [left, top, right, bottom] = frame.map(i64::from);
    let [client_left, client_top, client_right, client_bottom] = client.map(i64::from);
    if right - left != i64::from(size.0)
        || bottom - top != i64::from(size.1)
        || client_left < left
        || client_top < top
        || client_right > right
        || client_bottom > bottom
        || client_right <= client_left
        || client_bottom <= client_top
    {
        return Err("A geometria da janela mudou durante a captura; tente novamente.".into());
    }
    let width = (client_right - client_left) as u64;
    let height = (client_bottom - client_top) as u64;
    if width < 64 || height < 64 || width * height > 8_388_608 {
        return Err("A janela precisa ter entre 64 px e 8 megapixels para captura.".into());
    }
    Ok([
        (client_left - left) as u32,
        (client_top - top) as u32,
        (client_right - left) as u32,
        (client_bottom - top) as u32,
    ])
}

fn current_client_crop(window: HWND, size: (u32, u32)) -> crate::storage::Result<[u32; 4]> {
    unsafe {
        let mut bounds: RECT = mem::zeroed();
        if DwmGetWindowAttribute(
            window,
            DWMWA_EXTENDED_FRAME_BOUNDS as u32,
            (&mut bounds as *mut RECT).cast(),
            mem::size_of::<RECT>() as u32,
        ) < 0
        {
            return Err(
                "Não foi possível consultar os limites físicos da janela Minecraft.".into(),
            );
        }
        let mut client: RECT = mem::zeroed();
        if GetClientRect(window, &mut client) == 0 {
            return Err(std::io::Error::last_os_error().to_string());
        }
        let mut start = POINT {
            x: client.left,
            y: client.top,
        };
        let mut end = POINT {
            x: client.right,
            y: client.bottom,
        };
        if ClientToScreen(window, &mut start) == 0 || ClientToScreen(window, &mut end) == 0 {
            return Err(std::io::Error::last_os_error().to_string());
        }
        client_crop_rectangle(
            [bounds.left, bounds.top, bounds.right, bounds.bottom],
            [start.x, start.y, end.x, end.y],
            size,
        )
    }
}

impl GraphicsCaptureApiHandler for OneFrameCapture {
    type Flags = (std::path::PathBuf, usize);
    type Error = Box<dyn std::error::Error + Send + Sync>;

    fn new(context: Context<Self::Flags>) -> Result<Self, Self::Error> {
        Ok(Self {
            path: context.flags.0,
            window: context.flags.1,
        })
    }

    fn on_frame_arrived(
        &mut self,
        frame: &mut Frame<'_>,
        control: InternalCaptureControl,
    ) -> Result<(), Self::Error> {
        let [left, top, right, bottom] =
            current_client_crop(self.window as HWND, (frame.width(), frame.height()))?;
        let mut buffer = frame.buffer_crop(left, top, right, bottom)?;
        buffer.save_as_image(&self.path, ImageFormat::Png)?;
        control.stop();
        Ok(())
    }
}

/// Capture a visible Minecraft Bedrock window through Windows Graphics Capture.
/// This captures the game's composed DirectX surface even while the editor overlaps it.
pub fn capture(window_id: &str) -> crate::storage::Result<String> {
    let hwnd = parse_window_id(window_id)?;
    unsafe {
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            GetWindowThreadProcessId, IsIconic, IsWindow, IsWindowVisible,
        };
        if IsWindow(hwnd) == 0 || IsWindowVisible(hwnd) == 0 || IsIconic(hwnd) != 0 {
            return Err("A janela do Minecraft está fechada, oculta ou minimizada.".into());
        }
        let mut pid = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if !is_bedrock(pid) {
            return Err("A captura aceita somente uma janela atual do Minecraft Bedrock.".into());
        }

        let mut area: RECT = mem::zeroed();
        if windows_sys::Win32::UI::WindowsAndMessaging::GetClientRect(hwnd, &mut area) == 0 {
            return Err(std::io::Error::last_os_error().to_string());
        }
        let width = area.right - area.left;
        let height = area.bottom - area.top;
        let pixel_count = usize::try_from(width)
            .ok()
            .and_then(|w| usize::try_from(height).ok().and_then(|h| w.checked_mul(h)))
            .ok_or("Dimensões inválidas da janela Minecraft.")?;
        if width < 64 || height < 64 || pixel_count > 8_388_608 {
            return Err("A janela precisa ter entre 64 px e 8 megapixels para captura.".into());
        }

        let capture_directory = tempfile::tempdir().map_err(|error| error.to_string())?;
        let path = capture_directory.path().join("minecraft.png");
        let capture_window = Window::from_raw_hwnd(hwnd);
        let settings = Settings::new(
            capture_window,
            CursorCaptureSettings::WithoutCursor,
            DrawBorderSettings::WithoutBorder,
            SecondaryWindowSettings::Exclude,
            MinimumUpdateIntervalSettings::Default,
            DirtyRegionSettings::Default,
            ColorFormat::Rgba8,
            (path.clone(), hwnd as usize),
        );
        OneFrameCapture::start(settings).map_err(|error| {
            format!("Falha ao capturar a janela Minecraft com Windows Graphics Capture: {error}")
        })?;
        let png = std::fs::read(&path)
            .map_err(|error| format!("A captura do Minecraft não gerou imagem: {error}"))?;
        let captured = image::load_from_memory(&png)
            .map_err(|error| format!("A captura retornou PNG inválido: {error}"))?;
        let (captured_width, captured_height) = (captured.width(), captured.height());
        let captured_pixels = (captured_width as usize).saturating_mul(captured_height as usize);
        if captured_pixels == 0 || captured_pixels > 8_388_608 {
            return Err("A captura retornou dimensões inválidas.".into());
        }
        Ok(format!(
            "data:image/png;base64,{}",
            base64::engine::general_purpose::STANDARD.encode(png)
        ))
    }
}

pub fn sizes() -> crate::storage::Result<Vec<GameWindow>> {
    let mut rows: Vec<GameWindow> = Vec::new();
    let context = (&mut rows as *mut Vec<GameWindow>) as LPARAM;
    if unsafe { EnumWindows(Some(inspect), context) } == 0 {
        return Err(std::io::Error::last_os_error().to_string());
    }
    rows.sort_by_key(|window| {
        std::cmp::Reverse(i64::from(window.width) * i64::from(window.height))
    });
    Ok(rows)
}

#[cfg(test)]
mod tests {
    use super::{client_crop_rectangle, parse_window_id};

    #[test]
    fn crop_uses_client_geometry_instead_of_title_bar_only() {
        // A one-pixel visible border on each side caused 1922 != 1920 in the game test.
        assert_eq!(
            client_crop_rectangle([-1, 0, 1921, 1041], [0, 31, 1920, 1040], (1922, 1041)).unwrap(),
            [1, 31, 1921, 1040]
        );
        assert_eq!(
            client_crop_rectangle([-1500, -30, 421, 1081], [-1499, 1, 420, 1080], (1921, 1111))
                .unwrap(),
            [1, 31, 1920, 1110]
        );
    }

    #[test]
    fn crop_handles_borderless_and_scaled_device_coordinates_without_resizing() {
        assert_eq!(
            client_crop_rectangle([0, 0, 3840, 2160], [0, 0, 3840, 2160], (3840, 2160)).unwrap(),
            [0, 0, 3840, 2160]
        );
        assert_eq!(
            client_crop_rectangle([20, 10, 1944, 1120], [22, 56, 1942, 1118], (1924, 1110))
                .unwrap(),
            [2, 46, 1922, 1108]
        );
    }

    #[test]
    fn crop_refuses_stale_frames_and_out_of_bounds_client_rectangles() {
        assert!(
            client_crop_rectangle([0, 0, 1922, 1041], [1, 31, 1921, 1040], (1920, 1041)).is_err()
        );
        for client in [
            [-1, 31, 1920, 1040],
            [1, -1, 1920, 1040],
            [1, 31, 1923, 1040],
            [1, 31, 1920, 1042],
            [1, 31, 1, 1040],
        ] {
            assert!(client_crop_rectangle([0, 0, 1922, 1041], client, (1922, 1041)).is_err());
        }
    }

    #[test]
    fn crop_checks_resized_client_limits_before_allocating_the_frame() {
        assert!(
            client_crop_rectangle([0, 0, 7680, 4320], [0, 0, 7680, 4320], (7680, 4320)).is_err()
        );
        assert!(client_crop_rectangle([0, 0, 63, 64], [0, 0, 63, 64], (63, 64)).is_err());
    }

    #[test]
    fn parses_window_handle_as_hex() {
        assert_eq!(parse_window_id("0x2a").unwrap() as usize, 42);
    }

    #[test]
    fn rejects_malformed_or_null_window_handles() {
        for input in ["", "2a", "0x", "0xnope", "0x0", "0xffffffffffffffffx"] {
            assert!(parse_window_id(input).is_err(), "accepted {input:?}");
        }
    }
}
