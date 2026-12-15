#!/usr/bin/env python3
"""Run EAS with a terminal for the staging-only new-keystore prompt."""
import errno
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
# Interactive mode is needed solely for EAS's new staging keystore prompt.
for key in list(env):
    if key == "CI" or key.startswith("GITHUB_") or key.startswith("RUNNER_"):
        env.pop(key)
env["EXPO_NO_TELEMETRY"] = "1"
pid, fd = pty.fork()
if pid == 0:
    os.execvpe("npx", ["npx", "--yes", "eas-cli@16.28.0", "build", "--platform", "android",
                       "--profile", "preview", "--no-wait", "--clear-cache"], env)
ansi = re.compile(r"\x1b\[[0-?]*[ -/]*[@-~]")
prompt = re.compile(r"Generate (?:a )?new (?:Android )?[Kk]eystore\?", re.I)
url_pattern = re.compile(r"https://expo\.dev/accounts/aboamjad/projects/[A-Za-z0-9_-]+/builds/[a-fA-F0-9-]{36}")
buffer = ""
answered = False
links = set()
deadline = time.monotonic() + 600
last_output = time.monotonic()
while True:
    if time.monotonic() > deadline or time.monotonic() - last_output > 100:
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
