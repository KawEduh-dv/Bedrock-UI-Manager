use crate::storage::{io, safe_join, Result};
use std::{
    collections::HashSet,
    fs,
    io::{Read, Seek},
    path::{Path, PathBuf},
    sync::atomic::{AtomicBool, Ordering},
};
pub const MAX_FILES: usize = 40000;
#[derive(Default)]
pub struct Budget {
    total: u64,
    count: usize,
}
const MAX_TOTAL: u64 = 512 * 1024 * 1024;
const MAX_ENTRY: u64 = 32 * 1024 * 1024;
pub fn check(cancel: &AtomicBool) -> Result<()> {
    if cancel.load(Ordering::Acquire) {
        Err("Importação cancelada.".into())
    } else {
        Ok(())
    }
}
pub fn files(root: &Path, cancel: &AtomicBool) -> Result<Vec<PathBuf>> {
    fn walk(dir: &Path, depth: usize, out: &mut Vec<PathBuf>, cancel: &AtomicBool) -> Result<()> {
        check(cancel)?;
        if depth > 32 {
            return Err("Diretório excede 32 níveis.".into());
        }
        for e in io(fs::read_dir(dir))? {
            check(cancel)?;
            let e = io(e)?;
            let kind = io(e.file_type())?;
            if kind.is_symlink()
                || [".git", "node_modules", "target"]
                    .contains(&e.file_name().to_string_lossy().as_ref())
            {
                continue;
            }
            if kind.is_dir() {
                walk(&e.path(), depth + 1, out, cancel)?;
            } else if kind.is_file() {
                out.push(e.path());
                if out.len() > MAX_FILES {
                    return Err("Projeto excede 40 mil arquivos.".into());
                }
            }
        }
        Ok(())
    }
    let mut out = vec![];
    walk(root, 0, &mut out, cancel)?;
    out.sort();
    Ok(out)
}
pub fn extract(file: &Path, target: &Path, cancel: &AtomicBool) -> Result<()> {
    extract_with_budget(file, target, cancel, &mut Budget::default())
}
pub fn extract_with_budget(
    file: &Path,
    target: &Path,
    cancel: &AtomicBool,
    budget: &mut Budget,
) -> Result<()> {
    fn unpack<R: Read + Seek>(
        reader: R,
        target: &Path,
        depth: usize,
        total: &mut u64,
        count: &mut usize,
        cancel: &AtomicBool,
    ) -> Result<()> {
        if depth > 2 {
            return Err("Pacotes aninhados excedem dois níveis.".into());
        }
        io(fs::create_dir_all(target))?;
        let mut zip = zip::ZipArchive::new(reader).map_err(|e| e.to_string())?;
        let mut names = HashSet::new();
        for index in 0..zip.len() {
            check(cancel)?;
            *count += 1;
            if *count > MAX_FILES {
                return Err("Arquivo excede 40 mil entradas, incluindo pacotes aninhados.".into());
            }
            let mut e = zip.by_index(index).map_err(|e| e.to_string())?;
            let name = e.name().trim_end_matches('/').to_owned();
            if name.is_empty() {
                continue;
            }
            let path = safe_join(target, &name)?;
            if !names.insert(name.to_lowercase())
                || e.unix_mode().is_some_and(|m| m & 0o170000 == 0o120000)
            {
                return Err("Arquivo contém duplicatas ou links.".into());
            }
            *total = total.checked_add(e.size()).ok_or("Tamanho inválido.")?;
            if e.size() > MAX_ENTRY || *total > MAX_TOTAL {
                return Err(
                    "Arquivo excede os limites: 32 MiB por entrada / 512 MiB descompactados."
                        .into(),
                );
            }
            if e.is_dir() {
                continue;
            }
            let ext = path
                .extension()
                .unwrap_or_default()
                .to_string_lossy()
                .to_lowercase();
            if ![
                "mcpack", "mcaddon", "zip", "json", "jsonc", "lang", "png", "tga", "jpg", "jpeg",
            ]
            .contains(&ext.as_str())
            {
                continue;
            }
            let mut data = Vec::new();
            let mut chunk = [0u8; 65536];
            loop {
                check(cancel)?;
                let n = io(e.read(&mut chunk))?;
                if n == 0 {
                    break;
                }
                if data.len() + n > MAX_ENTRY as usize {
                    return Err("Entrada excede o limite real de descompressão.".into());
                }
                data.extend_from_slice(&chunk[..n]);
            }
            if ["mcpack", "mcaddon", "zip"].contains(&ext.as_str()) {
                unpack(
                    std::io::Cursor::new(data),
                    &target.join(format!("nested-{index}")),
                    depth + 1,
                    total,
                    count,
                    cancel,
                )?;
            } else {
                io(fs::create_dir_all(
                    path.parent().ok_or("Entrada inválida.")?,
                ))?;
                let mut f = io(fs::OpenOptions::new()
                    .write(true)
                    .create_new(true)
                    .open(path))?;
                io(std::io::Write::write_all(&mut f, &data))?;
            }
        }
        Ok(())
    }
    if io(fs::metadata(file))?.len() > 256 * 1024 * 1024 {
        return Err("Arquivo compactado maior que 256 MiB.".into());
    }
    unpack(
        io(fs::File::open(file))?,
        target,
        0,
        &mut budget.total,
        &mut budget.count,
        cancel,
    )
}
