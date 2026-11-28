#!/usr/bin/env bash
# Runs the Maestro smoke suite on the Android emulator in one go (see .maestro/README.md).
# Usage: scripts/e2e.sh <path-to-release-candidate.apk>
# Claude runs in WSL and drives the Windows emulator. The log goes to /tmp/cashmind-e2e-<time>/;
# Maestro keeps each run's screenshots under ~/.maestro/tests/<run>/. Both are outside the repo.
set -euo pipefail

APK=${1:?Usage: scripts/e2e.sh <apk>}
APP_ID=com.juancrestrepo.cashmind
EMULATOR='C:\Users\juanc\AppData\Local\Android\Sdk\emulator\emulator.exe'
AVD=Medium_Phone_API_37.0
RUN=/tmp/cashmind-e2e-$(date +%Y%m%d-%H%M%S)
LOG=$RUN/run.log
FLOWS=$(cd "$(dirname "$0")/../.maestro" && pwd)
mkdir -p "$RUN"
export PATH="$HOME/.maestro/bin:$PATH" MAESTRO_OPTS=-Xmx512m MAESTRO_CLI_NO_ANALYTICS=1

log() { echo "[$(date +%H:%M:%S)] $*" | tee -a "$LOG"; }
free_gb() { powershell.exe -NoProfile -Command "[math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB,1)" | tr -d '\r' | tr ',' '.'; }
check_memory() {
  local free; free=$(free_gb)
  log "Free memory: ${free} GB"
  if awk -v f="$free" -v min="$1" 'BEGIN { exit !(f < min) }'; then
    log "STOP: less than $1 GB free. Close Chrome and Android Studio, then run again."
    exit 2
  fi
}

command -v powershell.exe >/dev/null || { echo "powershell.exe not found: run this from WSL on the Windows PC."; exit 2; }

# Only ever the emulator: a real phone plugged in must never be wiped.
emulator_serial() { adb devices | tr -d '\r' | awk '/^emulator-[0-9]+\tdevice$/ { print $1; exit }'; }

SERIAL=$(emulator_serial)
if [ -z "$SERIAL" ]; then
  # Only a cold start needs the room: a running emulator already holds its memory.
  check_memory 7
  log "Starting the emulator (quick boot)"
  powershell.exe -NoProfile -Command "Start-Process -FilePath '$EMULATOR' -ArgumentList '-avd','$AVD','-memory','2048','-no-boot-anim','-no-audio' -WindowStyle Minimized"
fi
for _ in $(seq 1 300); do
  SERIAL=$(emulator_serial)
  if [ -n "$SERIAL" ] && [ "$(adb -s "$SERIAL" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; then break; fi
  SERIAL=
  sleep 2
done
[ -n "$SERIAL" ] || { log "STOP: the emulator did not boot within 10 minutes."; exit 2; }
export ANDROID_SERIAL=$SERIAL
log "Emulator ready: $SERIAL"

adb -s "$SERIAL" uninstall "$APP_ID" >/dev/null 2>&1 || true
adb -s "$SERIAL" install "$(wslpath -w "$APK")" | tee -a "$LOG"

status=0
adb -s "$SERIAL" shell cmd uimode night no >/dev/null
log "Flow 01 (light mode)"
(cd "$RUN" && maestro --device "$SERIAL" test "$FLOWS/01-core-journey.yaml") >>"$LOG" 2>&1 || status=1
adb -s "$SERIAL" shell cmd uimode night yes >/dev/null
log "Flow 02 (dark mode)"
(cd "$RUN" && maestro --device "$SERIAL" test "$FLOWS/02-entry-form-native.yaml") >>"$LOG" 2>&1 || status=1
adb -s "$SERIAL" shell cmd uimode night no >/dev/null

check_memory 0.9
if [ "$status" -eq 0 ]; then log "PASS: every flow passed"; else log "FAIL: see $LOG and ~/.maestro/tests/"; fi
log "Log: $LOG. Screenshots: the newest runs under ~/.maestro/tests/. The emulator is left running for the rest of the release."
exit "$status"
