#!/usr/bin/env bash
set -euo pipefail

shopt -s nullglob
packages=(rust-app/target/release/bundle/deb/*.deb)
if (( ${#packages[@]} != 1 )); then
    echo "Expected one Tauri Debian package, found ${#packages[@]}" >&2
    exit 1
fi
package=$(realpath "${packages[0]}")
artifact_dir=$(realpath -m artifacts/linux-release)
mkdir -p "$artifact_dir"
test "$(dpkg-deb --field "$package" Architecture)" = amd64
version=$(dpkg-deb --field "$package" Version)
test "$version" = "$(sed -n 's/^version = "\(.*\)"/\1/p' rust-app/Cargo.toml | head -1)"
test "$(git rev-parse HEAD)" = "${GITHUB_SHA:-$(git rev-parse HEAD)}"

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
dpkg-deb --extract "$package" "$work"
program="$work/usr/bin/bedrock-ui-manager-rust"
test -x "$program"
file "$program" > "$artifact_dir/ELF.txt"
grep -q 'ELF 64-bit.*x86-64' "$artifact_dir/ELF.txt"
ldd "$program" > "$artifact_dir/LDD.txt"
if grep -q 'not found' "$artifact_dir/LDD.txt"; then
    cat "$artifact_dir/LDD.txt" >&2
    exit 1
fi

mkdir -p "$work/fixture"
printf '%s\n' '{"namespace":"linux_fixture","main":{"type":"panel","size":[240,120],"controls":[{"label":{"type":"label","text":"Linux smoke test"}}]}}' > "$work/fixture/linux_fixture.json"
export BUI_RUST_TEST=1 BUI_RUST_DATA="$work/profile"
xvfb-run -a -s '-screen 0 1680x1050x24' dbus-run-session -- bash -euo pipefail -c '
  cd "$1"
  "$2" "$1/fixture/linux_fixture.json" > "$3/STARTUP.log" 2>&1 &
  app_pid=$!
  trap "kill $app_pid 2>/dev/null || true; wait $app_pid 2>/dev/null || true" EXIT
  timeout 60 xdotool search --sync --onlyvisible --name "^Bedrock UI Manager Rust [0-9]" > /dev/null
  for attempt in $(seq 1 60); do
    if [ -f "$BUI_RUST_DATA/linux-smoke.json" ]; then break; fi
    kill -0 "$app_pid"
    sleep 1
  done
  if [ ! -f "$BUI_RUST_DATA/linux-smoke.json" ]; then
    cat "$3/STARTUP.log" >&2
    echo "Linux WebView did not report editor initialization" >&2
    exit 1
  fi
  cp "$BUI_RUST_DATA/linux-smoke.json" "$3/SMOKE.json"
  if [ "$(jq -r .status "$3/SMOKE.json")" != passed ]; then
    cat "$3/SMOKE.json" "$3/STARTUP.log" >&2
    exit 1
  fi
  kill -0 "$app_pid"
  for attempt in $(seq 1 15); do
    # X11 can replace the initial window as WebKit finishes starting.
    # Query visible windows again and capture a current ID individually.
    for window_id in $(xdotool search --onlyvisible --name "^Bedrock UI Manager Rust [0-9]" || true); do
      if xdotool getwindowname "$window_id" > "$3/WINDOW.txt" 2>/dev/null &&
          import -window "$window_id" "$3/launch.png" 2>/dev/null &&
          test -s "$3/launch.png"; then
        exit 0
      fi
    done
    kill -0 "$app_pid"
    sleep 1
  done
  echo "The verified Linux application did not provide a stable visible X11 window for the screenshot." >&2
  exit 1
' _ "$work" "$program" "$artifact_dir"

artifact="Bedrock-UI-Manager-v$version-linux-amd64.deb"
cp -- "$package" "$artifact_dir/$artifact"
git rev-parse HEAD > "$artifact_dir/COMMIT.txt"
(cd "$artifact_dir" && sha256sum "$artifact" > SHA256SUMS)
