#!/usr/bin/env python3
"""Run EAS with a terminal for the staging-only new-keystore prompt."""
import errno
import fcntl
from pathlib import Path
import json
import struct
import termios
import hashlib
import os
import pty
import re
import select
import signal
import subprocess
import sys
import time

env = dict(os.environ)
if env.get("EXPO_PUBLIC_SUPABASE_URL") != "https://cfusfmmlvifkfjymhexo.supabase.co":
    sys.exit("Unexpected Supabase URL; refusing build")
if hashlib.sha256(env.get("EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "").encode()).hexdigest() != "082322f078584c79a88a621c8a3981873459194a4e850978827066fc75b5aa4d":
    sys.exit("Unexpected Banana-Test key; refusing build")
subprocess.run(["node", "-e", """
const config = require('./app.config.js')({config: require('./app.json').expo});
if (config.android.package !== 'com.bananamarketplace.app.staging' || config.name !== 'Banana Test')
  process.exit(1);
"""], check=True)
# Check for an already submitted build before retrying.
listing = subprocess.run(
    ["npx", "--yes", "eas-cli@16.28.0", "build:list", "--platform", "android",
     "--profile", "preview", "--distribution", "internal",
     "--app-identifier", "com.bananamarketplace.app.staging",
     "--git-commit-hash", "2761c84b0b7c541526b883b01fdcd8ca2697498e",
     "--limit", "10", "--non-interactive", "--json"],
    capture_output=True, text=True, timeout=90, check=True)
builds = json.loads(listing.stdout)
if not isinstance(builds, list):
    sys.exit("Unable to verify existing staging builds")
for build in builds:
    if build.get("status") not in ("ERRORED", "CANCELED"):
        build_id = build.get("id", "")
        if re.fullmatch(r"[a-fA-F0-9-]{36}", build_id):
            print("Existing EAS build: https://expo.dev/accounts/aboamjad/projects/banana-marketplace/builds/" + build_id, flush=True)
        sys.exit("Existing staging build found; refusing duplicate submission")
# Interactive mode is needed solely for EAS's new staging keystore prompt.
for key in list(env):
    if key == "CI" or key.startswith("GITHUB_") or key.startswith("RUNNER_"):
        env.pop(key)
env["EXPO_NO_TELEMETRY"] = "1"
env["TERM"] = "xterm"
env["FORCE_COLOR"] = "0"
candidates = []
for manifest in (Path.home() / ".npm" / "_npx").glob("*/node_modules/eas-cli/package.json"):
    if json.loads(manifest.read_text()).get("version") == "16.28.0":
        executable = manifest.parent.parent / ".bin" / "eas"
        if executable.exists():
            candidates.append(executable)
if not candidates:
    sys.exit("Pinned EAS CLI executable not found in npm cache")
eas_binary = str(candidates[0])
pid, fd = pty.fork()
if pid == 0:
    os.execvpe("node", ["node", eas_binary, "build", "--platform", "android",
                       "--profile", "preview", "--no-wait", "--clear-cache"], env)
fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 40, 120, 0, 0))
ansi = re.compile(r"\x1b\[[0-?]*[ -/]*[@-~]")
prompt = re.compile(r"Generate (?:a )?new (?:Android )?[Kk]eystore\?", re.I)
url_pattern = re.compile(r"https://expo\.dev/accounts/aboamjad/projects/[A-Za-z0-9_-]+/builds/[a-fA-F0-9-]{36}")
buffer = ""
answered = False
updates_declined = False
links = set()
deadline = time.monotonic() + 600
last_output = time.monotonic()
while True:
    if time.monotonic() > deadline or time.monotonic() - last_output > 100:
        clean = ansi.sub("", buffer)
        words = re.findall(r"\b(?:generate|new|android|keystore|create|credentials|build|error|failed|not|interactive|logged|in|yes|no|account|project|warning|upload|npm|node|permission|token|using|remote|select|password)\b", clean[-4000:], re.I)
        print("EAS terminal diagnostic words: " + " ".join(words[-40:]), flush=True)
        allowed = set("npm error ERR WARN warn code EACCES ENOENT ENOTFOUND ETIMEDOUT EAI_AGAIN canceled cancelled command failed failure not found could determine executable to run generate a new android keystore credentials remote build project logged in as using EXPO_TOKEN interactive non-interactive permission denied select yes no generate create warning update available install installing packages package need would you like ok proceed now username account expo eas node git version invalid missing required process exited command line option unknown".lower().split())
        def safe_word(word):
            stripped = word.strip(".,:;!?()[]{}'\"")
            return stripped if stripped.lower() in allowed else "[redacted]"
        for label, part in [("first", clean[:1800]), ("last", clean[-1800:])]:
            print("EAS " + label + " output words: " + " ".join(map(safe_word, part.split()[:120] if label == "first" else part.split()[-120:])), flush=True)
        os.killpg(pid, signal.SIGTERM)
        os.waitpid(pid, 0)
        sys.exit("EAS terminal timed out; check the build dashboard before retrying")
    ready, _, _ = select.select([fd], [], [], 1)
    if not ready:
        continue
    try:
        chunk = os.read(fd, 8192)
    except OSError as exc:
        if exc.errno == errno.EIO:
            break
        raise
    if not chunk:
        break
    last_output = time.monotonic()
    buffer = (buffer + chunk.decode("utf-8", "replace"))[-16000:]
    clean = ansi.sub("", buffer)
    if not updates_declined and re.search(r"Would you like to install[^\r\n?]*expo-updates[^\r\n?]*\?", clean, re.I):
        os.write(fd, b"n\r")
        updates_declined = True
        print("Declined optional expo-updates installation to preserve approved source", flush=True)
    if not answered and prompt.search(clean):
        os.write(fd, b"y\r")
        answered = True
        print("Accepted EAS new keystore prompt for verified staging package", flush=True)
    for link in url_pattern.findall(clean):
        if link not in links:
            links.add(link)
            print("EAS build: " + link, flush=True)
_, status = os.waitpid(pid, 0)
code = os.waitstatus_to_exitcode(status)
if code != 0:
    sys.exit("EAS command failed (exit %s); check signing setup in Expo" % code)
if not links:
    sys.exit("EAS returned without a build link; check the Expo dashboard before retrying")
