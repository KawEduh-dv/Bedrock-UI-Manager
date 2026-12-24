//! Localized changes to the UI catalog; unrelated JSON5 text remains untouched.
use crate::storage::{decode, encode, parse_json, Result};
use serde_json::json;

fn trivia(text: &str, mut at: usize) -> Result<usize> {
    while at < text.len() {
        let tail = &text[at..];
        let ch = tail.chars().next().unwrap();
        if ch.is_whitespace() || ch == '\u{feff}' {
            at += ch.len_utf8();
        } else if tail.starts_with("//") {
            at += 2;
            while at < text.len() {
                let ch = text[at..].chars().next().unwrap();
                if matches!(ch, '\n' | '\r' | '\u{2028}' | '\u{2029}') {
                    break;
                }
                at += ch.len_utf8();
            }
        } else if tail.starts_with("/*") {
            at += tail
                .find("*/")
                .ok_or("Comentário de catálogo incompleto.")?
                + 2;
        } else {
            break;
        }
    }
    Ok(at)
}

fn string_end(text: &str, at: usize) -> Result<usize> {
    let quote = text.as_bytes()[at];
    let mut pos = at + 1;
    while pos < text.len() {
        let ch = text[pos..].chars().next().unwrap();
        pos += ch.len_utf8();
        if ch == '\\' {
            if let Some(escaped) = text[pos..].chars().next() {
                pos += escaped.len_utf8();
            }
        } else if ch as u32 == quote as u32 {
            return Ok(pos);
        }
    }
    Err("String de catálogo incompleta.".into())
}

fn value_end(text: &str, at: usize) -> Result<usize> {
    let first = *text
        .as_bytes()
        .get(at)
        .ok_or("Valor ausente no catálogo.")?;
    if matches!(first, b'\'' | b'"') {
        return string_end(text, at);
    }
    if matches!(first, b'[' | b'{') {
        let mut closers = vec![if first == b'[' { b']' } else { b'}' }];
        let mut pos = at + 1;
        while pos < text.len() {
            pos = trivia(text, pos)?;
            let ch = *text.as_bytes().get(pos).ok_or("Catálogo incompleto.")?;
            match ch {
                b'\'' | b'"' => {
                    pos = string_end(text, pos)?;
                    continue;
                }
                b'[' => closers.push(b']'),
                b'{' => closers.push(b'}'),
                b']' | b'}' => {
                    if closers.pop() != Some(ch) {
                        return Err("Delimitadores inválidos no catálogo.".into());
                    }
                    if closers.is_empty() {
                        return Ok(pos + 1);
                    }
                }
                _ => {}
            }
            pos += text[pos..].chars().next().unwrap().len_utf8();
        }
        return Err("Catálogo incompleto.".into());
    }
    let mut pos = at;
    while pos < text.len() {
        let ch = text[pos..].chars().next().unwrap();
        if ch.is_whitespace()
            || ch == '\u{feff}'
            || ",]}".contains(ch)
            || text[pos..].starts_with("//")
            || text[pos..].starts_with("/*")
        {
            break;
        }
        pos += ch.len_utf8();
    }
    if pos == at {
        Err("Valor inválido no catálogo.".into())
    } else {
        Ok(pos)
    }
}

fn catalog_array(text: &str) -> Result<(usize, usize)> {
    let mut pos = trivia(text, 0)?;
    if text.as_bytes().get(pos) != Some(&b'{') {
        return Err("O catálogo precisa ser um objeto.".into());
    }
    pos += 1;
    let mut found = None;
    loop {
        pos = trivia(text, pos)?;
        if text.as_bytes().get(pos) == Some(&b'}') {
            break;
        }
        let start = pos;
        if matches!(text.as_bytes().get(pos), Some(b'\'' | b'"')) {
            pos = string_end(text, pos)?;
        } else {
            while let Some(ch) = text[pos..].chars().next() {
                if ch == ':' || ch.is_whitespace() || ch == '/' || ch == '\u{feff}' {
                    break;
                }
                pos += ch.len_utf8();
            }
        }
        let key = parse_json(&format!("{{{}:null}}", &text[start..pos]))?;
        pos = trivia(text, pos)?;
        if text.as_bytes().get(pos) != Some(&b':') {
            return Err("Propriedade de catálogo inválida.".into());
        }
        pos = trivia(text, pos + 1)?;
        let end = value_end(text, pos)?;
        // JSON5's last duplicate property wins, matching parse_json.
        if key.get("ui_defs").is_some() {
            found = Some((pos, end));
        }
        pos = trivia(text, end)?;
        match text.as_bytes().get(pos) {
            Some(b',') => pos += 1,
            Some(b'}') => break,
            _ => return Err("Separador de catálogo inválido.".into()),
        }
    }
    found
        .filter(|(start, _)| text.as_bytes()[*start] == b'[')
        .ok_or_else(|| "_ui_defs precisa conter uma lista ui_defs.".into())
}

pub(crate) fn append_ui_definitions(bytes: &[u8], files: &[String]) -> Result<Vec<u8>> {
    let decoded = decode(bytes);
    if !decoded.lossless {
        return Err("Codificação de catálogo inválida; exportação não alterada.".into());
    }
    let text = decoded.text;
    let mut expected = parse_json(&text)?;
    let definitions = expected["ui_defs"]
        .as_array_mut()
        .ok_or("_ui_defs precisa conter uma lista ui_defs.")?;
    let mut additions = vec![];
    for file in files {
        if !definitions
            .iter()
            .any(|v| v.as_str().is_some_and(|s| s.eq_ignore_ascii_case(file)))
        {
            definitions.push(json!(file));
            additions.push(serde_json::to_string(file).map_err(|e| e.to_string())?);
        }
    }
    if additions.is_empty() {
        return Ok(bytes.to_vec());
    }
    let (start, end) = catalog_array(&text)?;
    let close = end - 1;
    let mut pos = trivia(&text, start + 1)?;
    let mut first = None;
    let mut last_end = None;
    let mut trailing_comma = false;
    while pos < close {
        first.get_or_insert(pos);
        pos = value_end(&text, pos)?;
        last_end = Some(pos);
        trailing_comma = false;
        pos = trivia(&text, pos)?;
        if text.as_bytes().get(pos) == Some(&b',') {
            trailing_comma = true;
            pos = trivia(&text, pos + 1)?;
        } else if pos != close {
            return Err("Separador da lista ui_defs inválido.".into());
        }
    }
    let line_start = text[..close].rfind('\n').map_or(0, |i| i + 1);
    let closing_indent = &text[line_start..close];
    let multiline =
        text[start..close].contains('\n') && closing_indent.chars().all(char::is_whitespace);
    let (insert_at, insertion) = if multiline {
        let newline = if text.contains("\r\n") { "\r\n" } else { "\n" };
        let indent = first
            .and_then(|at| {
                let line = text[..at].rfind('\n').map_or(0, |i| i + 1);
                let prefix = &text[line..at];
                prefix
                    .chars()
                    .all(char::is_whitespace)
                    .then(|| prefix.to_owned())
            })
            .unwrap_or_else(|| format!("{closing_indent}  "));
        let mut lines = additions
            .iter()
            .map(|v| format!("{indent}{v}"))
            .collect::<Vec<_>>()
            .join(&format!(",{newline}"));
        if trailing_comma {
            lines.push(',');
        }
        lines.push_str(newline);
        (line_start, lines)
    } else {
        let prefix = if close == start + 1 { "" } else { " " };
        (
            close,
            format!(
                "{prefix}{}{}",
                additions.join(", "),
                if trailing_comma { "," } else { "" }
            ),
        )
    };
    let mut output = text.clone();
    output.insert_str(insert_at, &insertion);
    if !trailing_comma {
        if let Some(at) = last_end {
            output.insert(at, ',');
        }
    }
    if parse_json(&output)? != expected {
        return Err("A atualização localizada do catálogo não passou na validação.".into());
    }
    Ok(encode(&output, decoded.encoding))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn preserves_comments_unknown_properties_and_trailing_comma() {
        let original = "// header\r\n{\r\n  custom: {ui_defs: [\"ignore\"]}, // ]\r\n  ui_defs: [\r\n    'ui/a.json', /* keep ] */\r\n    // final note\r\n  ],\r\n  after: 'unchanged',\r\n}\r\n";
        let result = append_ui_definitions(original.as_bytes(), &["ui/b.json".into()]).unwrap();
        let result = String::from_utf8(result).unwrap();
        assert_eq!(
            result,
            original.replace(
                "    // final note\r\n  ]",
                "    // final note\r\n    \"ui/b.json\",\r\n  ]"
            )
        );
    }
    #[test]
    fn comma_is_inserted_before_line_comment() {
        let original = "{\"ui_defs\":[\n  \"ui/a.json\" // retain this comment\n],\"other\":true}";
        let result = String::from_utf8(
            append_ui_definitions(original.as_bytes(), &["ui/b.json".into()]).unwrap(),
        )
        .unwrap();
        assert!(result.contains("\"ui/a.json\", // retain this comment\n  \"ui/b.json\"\n]"));
    }
    #[test]
    fn supports_inline_arrays_and_last_duplicate_key() {
        for original in [
            "{ui_defs:[]}",
            "{ui_defs:['ui/a.json']}",
            "{ui_defs:['ui/a.json',]}",
            "{ui_defs:[/* ] */]}",
            "{ui_defs:['first'],ui_defs:['ui/a.json']}",
        ] {
            let bytes = append_ui_definitions(original.as_bytes(), &["ui/b.json".into()]).unwrap();
            let value = parse_json(&String::from_utf8(bytes).unwrap()).unwrap();
            assert_eq!(
                value["ui_defs"].as_array().unwrap().last().unwrap(),
                "ui/b.json"
            );
        }
    }
    #[test]
    fn preserves_encodings_and_is_idempotent() {
        for encoding in ["utf-8", "utf-8-bom", "utf-16le", "utf-16be"] {
            let original = encode("{ui_defs:['ui/ação.json'], label:'☃'}", encoding);
            assert_eq!(
                append_ui_definitions(&original, &["ui/ação.json".into()]).unwrap(),
                original
            );
            let result = append_ui_definitions(&original, &["ui/new.json".into()]).unwrap();
            assert_eq!(decode(&result).encoding, encoding);
            assert_eq!(
                append_ui_definitions(&result, &["UI/NEW.JSON".into()]).unwrap(),
                result
            );
            assert!(decode(&result).text.contains("label:'☃'"));
        }
    }
    #[test]
    fn rejects_lossy_or_invalid_catalogs() {
        for bytes in [
            b"{ui_defs:42}".as_slice(),
            b"{ui_defs:[]\xff}",
            b"{ui_defs:['unfinished]}",
        ] {
            assert!(append_ui_definitions(bytes, &["ui/b.json".into()]).is_err());
        }
    }
    #[test]
    fn ignores_lookalike_keys_and_quoted_delimiters() {
        let original = r#"{"nested":{"ui_defs":["ignore"]},"fake":"[} ui_defs ]","ui\u005fdefs":[{"custom":"] /*"},"ui/a.json"]}"#;
        let output = append_ui_definitions(original.as_bytes(), &["ui/b.json".into()]).unwrap();
        let output = String::from_utf8(output).unwrap();
        assert_eq!(
            output,
            original.replace("\"ui/a.json\"]", "\"ui/a.json\", \"ui/b.json\"]")
        );
    }
}
