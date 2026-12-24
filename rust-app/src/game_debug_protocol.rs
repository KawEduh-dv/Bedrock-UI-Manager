//! Framing and handshake for Mojang's supported Minecraft script debugger.
//! Wire reference: Mojang/minecraft-debugger, src/message-stream-parser.ts and
//! src/protocol-events.ts (MIT). This channel is distinct from UI screenshots.
use crate::storage::Result;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashSet;

pub const MAX_FRAME_BYTES: usize = 4 * 1024 * 1024;
pub const PROTOCOL_VERSION: u64 = 11;

#[derive(Default)]
pub struct FrameDecoder {
    buffer: Vec<u8>,
    expected: Option<usize>,
}
impl FrameDecoder {
    /// Appends complete messages even if a later frame in this chunk is invalid.
    /// Discard the decoder after a framing error.
    pub fn push(&mut self, mut bytes: &[u8], messages: &mut Vec<Value>) -> Result<()> {
        while !bytes.is_empty() {
            let target = self.expected.unwrap_or(9);
            let count = (target - self.buffer.len()).min(bytes.len());
            self.buffer.extend_from_slice(&bytes[..count]);
            bytes = &bytes[count..];
            if self.buffer.len() != target {
                continue;
            }
            match self.expected {
                None => {
                    if self.buffer[8] != b'\n'
                        || !self.buffer[..8].iter().all(u8::is_ascii_hexdigit)
                    {
                        return Err("Cabeçalho inválido no canal de dados do Minecraft.".into());
                    }
                    let header = std::str::from_utf8(&self.buffer[..8])
                        .map_err(|error| error.to_string())?;
                    let length =
                        usize::from_str_radix(header, 16).map_err(|error| error.to_string())?;
                    if !(2..=MAX_FRAME_BYTES).contains(&length) {
                        return Err("O quadro do debugger excedeu o limite de segurança.".into());
                    }
                    self.expected = Some(length);
                }
                Some(_) => {
                    if self.buffer.last() != Some(&b'\n') {
                        return Err("Quadro incompleto no canal de dados do Minecraft.".into());
                    }
                    let message: Value = serde_json::from_slice(&self.buffer)
                        .map_err(|error| format!("Mensagem inválida do debugger: {error}"))?;
                    if !message.is_object() {
                        return Err("O debugger retornou uma mensagem que não é um objeto.".into());
                    }
                    messages.push(message);
                    self.expected = None;
                }
            }
            self.buffer.clear();
        }
        Ok(())
    }
    pub fn finish(&self) -> Result<()> {
        if self.expected.is_some() || !self.buffer.is_empty() {
            return Err(
                "A conexão foi encerrada antes de completar a mensagem do Minecraft.".into(),
            );
        }
        Ok(())
    }
}

pub fn encode(message: &Value) -> Result<Vec<u8>> {
    if !message.is_object() {
        return Err("A mensagem do debugger deve ser um objeto.".into());
    }
    let body = serde_json::to_vec(message).map_err(|error| error.to_string())?;
    let length = body.len() + 1;
    if length > MAX_FRAME_BYTES {
        return Err("A mensagem do debugger excede o limite de segurança.".into());
    }
    let mut encoded = format!("{length:08x}\n").into_bytes();
    encoded.extend(body);
    encoded.push(b'\n');
    Ok(encoded)
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ScriptModule {
    pub name: String,
    pub module_uuid: String,
}
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Handshake {
    pub version: u64,
    pub plugins: Vec<ScriptModule>,
    pub requires_passcode: bool,
}
impl Handshake {
    pub fn from_message(message: &Value) -> Result<Option<Self>> {
        if message["type"] != "event" || message["event"]["type"] != "ProtocolEvent" {
            return Ok(None);
        }
        let event = &message["event"];
        let version = event["version"]
            .as_u64()
            .ok_or("O debugger não informou a versão do protocolo.")?;
        if !(2..=PROTOCOL_VERSION).contains(&version) {
            return Err(format!("Protocolo do Minecraft não suportado: {version}."));
        }
        let empty = Vec::new();
        let plugins = match event.get("plugins") {
            None | Some(Value::Null) => &empty,
            Some(value) => value
                .as_array()
                .ok_or("O debugger informou uma lista de módulos inválida.")?,
        };
        if plugins.len() > 128 {
            return Err("O debugger informou módulos demais.".into());
        }
        let mut modules = Vec::new();
        let mut identities = HashSet::new();
        for plugin in plugins {
            let module: ScriptModule =
                serde_json::from_value(plugin.clone()).map_err(|error| error.to_string())?;
            if module.name.len() > 4096
                || uuid::Uuid::parse_str(&module.module_uuid).is_err()
                || !identities.insert(module.module_uuid.to_lowercase())
            {
                return Err("Identidade de módulo inválida ou duplicada no debugger.".into());
            }
            modules.push(module);
        }
        let requires_passcode = match event.get("require_passcode") {
            None => false,
            Some(value) => value
                .as_bool()
                .ok_or("Exigência de autenticação inválida no debugger.")?,
        };
        Ok(Some(Self {
            version,
            plugins: modules,
            requires_passcode,
        }))
    }
    pub fn response(&self, target: Option<&str>, passcode: Option<&str>) -> Result<Value> {
        if self.version == 2 {
            return Ok(json!({"type":"protocol","version":2}));
        }
        if self.requires_passcode && passcode.is_none_or(str::is_empty) {
            return Err("O Minecraft exige o código de acesso do debugger.".into());
        }
        let selected = match target {
            Some(uuid) => Some(
                self.plugins
                    .iter()
                    .find(|module| module.module_uuid.eq_ignore_ascii_case(uuid))
                    .ok_or("O módulo escolhido não está carregado no Minecraft.")?,
            ),
            None if self.plugins.len() == 1 => self.plugins.first(),
            None if self.plugins.is_empty() => None,
            None => {
                return Err("Escolha um dos módulos carregados para conectar o debugger.".into())
            }
        };
        let mut response = json!({"type":"protocol","version":self.version});
        if let Some(module) = selected {
            response["target_module_uuid"] = json!(module.module_uuid);
        }
        if self.requires_passcode {
            if let Some(passcode) = passcode {
                response["passcode"] = json!(passcode);
            }
        }
        Ok(response)
    }
}
