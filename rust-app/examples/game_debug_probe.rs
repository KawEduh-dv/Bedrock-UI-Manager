//! Local-only supported debugger probe. Never pauses or evaluates scripts.
//! A protocol-compatible local peer is not proof of Minecraft process identity.
use bedrock_ui_manager_rust::game_debug_protocol::{encode, FrameDecoder, Handshake};
use serde::Serialize;
use serde_json::{json, Value};
use std::{
    io::{BufWriter, Read, Write},
    net::{Ipv4Addr, SocketAddrV4, TcpListener, TcpStream},
    time::{Duration, Instant},
};
const MAX_EVENTS: usize = 128;
const MAX_EVIDENCE_BYTES: usize = 8 * 1024 * 1024;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Report {
    status: &'static str,
    transport: &'static str,
    handshake_response_sent: bool,
    peer_identity_verified: bool,
    runtime_ui_captured: bool,
    ocr_used: bool,
    termination: String,
    error: Option<String>,
    retained_bytes: usize,
    messages: Vec<Value>,
}
fn save(path: &str, report: &Report) -> Result<(), Box<dyn std::error::Error>> {
    let mut writer = BufWriter::new(std::fs::File::create(path)?);
    serde_json::to_writer_pretty(&mut writer, report)?;
    writer.flush()?;
    Ok(())
}
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<_> = std::env::args().skip(1).collect();
    if args.len() < 3 {
        return Err(
            "Expected connect|listen, loopback port, output JSON and optional module UUID".into(),
        );
    }
    let mut report = Report {
        status: "running",
        transport: "Mojang.debugger.compatible_loopback",
        handshake_response_sent: false,
        peer_identity_verified: false,
        runtime_ui_captured: false,
        ocr_used: false,
        termination: String::new(),
        error: None,
        retained_bytes: 0,
        messages: Vec::new(),
    };
    save(&args[2], &report)?;
    let result = run(&args, &mut report);
    report.status = if result.is_ok() {
        "completed"
    } else {
        "failed"
    };
    if let Err(error) = &result {
        report.error = Some(error.to_string());
        if report.termination.is_empty() {
            report.termination = "error".into();
        }
    }
    save(&args[2], &report)?;
    println!("{} original debugger messages; response sent={}; peer identity verified=false; original UI values not established.",report.messages.len(),report.handshake_response_sent);
    result
}
fn run(args: &[String], report: &mut Report) -> Result<(), Box<dyn std::error::Error>> {
    let port: u16 = args[1].parse()?;
    if port == 0 {
        return Err("Select a nonzero loopback port".into());
    }
    let address = SocketAddrV4::new(Ipv4Addr::LOCALHOST, port);
    let timeout_ms = std::env::var("BUI_DEBUG_PROBE_TIMEOUT_MS")
        .ok()
        .and_then(|value| value.parse::<u64>().ok())
        .unwrap_or(45000)
        .clamp(100, 45000);
    let started = Instant::now();
    let duration = Duration::from_millis(timeout_ms);
    let mut socket = match args[0].as_str() {
        "connect" => TcpStream::connect_timeout(&address.into(), Duration::from_secs(2))?,
        "listen" => {
            let listener = TcpListener::bind(address)?;
            listener.set_nonblocking(true)?;
            println!("Awaiting a protocol-compatible peer only on loopback port {port}.");
            loop {
                match listener.accept() {
                    Ok((stream, peer)) if peer.ip().is_loopback() => break stream,
                    Ok(_) => continue,
                    Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => {
                        if started.elapsed() >= duration.min(Duration::from_secs(30)) {
                            report.termination = "no_connection".into();
                            return Err("No local debugger connected".into());
                        }
                        std::thread::sleep(Duration::from_millis(20));
                    }
                    Err(error) => return Err(error.into()),
                }
            }
        }
        _ => return Err("Only connect and listen modes are supported".into()),
    };
    socket.set_read_timeout(Some(Duration::from_millis(timeout_ms.min(250))))?;
    socket.set_write_timeout(Some(Duration::from_secs(1)))?;
    let mut decoder = FrameDecoder::default();
    let mut buffer = [0u8; 65536];
    while started.elapsed() < duration {
        let count = match socket.read(&mut buffer) {
            Ok(0) => {
                report.termination = "peer_closed".into();
                decoder.finish().map_err(std::io::Error::other)?;
                if !report.handshake_response_sent {
                    return Err("Local peer closed without a supported protocol handshake".into());
                }
                return Ok(());
            }
            Ok(count) => count,
            Err(error)
                if matches!(
                    error.kind(),
                    std::io::ErrorKind::WouldBlock | std::io::ErrorKind::TimedOut
                ) =>
            {
                continue
            }
            Err(error) => return Err(error.into()),
        };
        let mut messages = Vec::new();
        let framing_result = decoder.push(&buffer[..count], &mut messages);
        if framing_result.is_err() {
            report.termination = "invalid_frame".into();
        }
        for message in messages {
            let bytes = serde_json::to_vec(&message)?.len();
            if report.messages.len() >= MAX_EVENTS
                || bytes > MAX_EVIDENCE_BYTES - report.retained_bytes
            {
                report.termination = "evidence_limit".into();
                return Err("Local evidence budget reached; capture is partial".into());
            }
            report.retained_bytes += bytes;
            report.messages.push(message);
            if framing_result.is_err() {
                continue;
            }
            let message = report.messages.last().ok_or("Missing retained message")?;
            if let Some(handshake) =
                Handshake::from_message(message).map_err(std::io::Error::other)?
            {
                if report.handshake_response_sent {
                    return Err("Repeated protocol announcement".into());
                }
                // Setting a secret never authorizes sending it to a local process.
                let authorized = args
                    .iter()
                    .skip(3)
                    .any(|arg| arg == "--authorize-local-peer-passcode");
                let passcode = if authorized && handshake.requires_passcode {
                    std::env::var("BUI_DEBUG_PASSCODE").ok()
                } else {
                    None
                };
                let response = handshake
                    .response(
                        args.get(3)
                            .filter(|arg| !arg.starts_with("--"))
                            .map(String::as_str),
                        passcode.as_deref(),
                    )
                    .map_err(std::io::Error::other)?;
                socket.write_all(&encode(&response).map_err(std::io::Error::other)?)?;
                report.handshake_response_sent = true;
            }
            if report.handshake_response_sent && message["event"]["type"] == "StoppedEvent" {
                socket.write_all(
                    &encode(&json!({"type":"resume"})).map_err(std::io::Error::other)?,
                )?;
            }
        }
        framing_result.map_err(std::io::Error::other)?;
    }
    report.termination = "deadline".into();
    decoder.finish().map_err(std::io::Error::other)?;
    Err("Local debugger observation deadline reached; capture is partial".into())
}
