"""Run with python3 tests/menu.py after bun run build on Linux."""
import os
from pathlib import Path
import pty
import select
import signal
import subprocess
import tempfile
import termios
import time


def expect(screen):
    output = b""
    deadline = time.monotonic() + 4
    while screen not in output and time.monotonic() < deadline:
        if select.select([master], [], [], 0.2)[0]:
            output += os.read(master, 65536)
    assert screen in output, (screen, output[-600:])


def press(keys, screen):
    os.write(master, keys)
    expect(screen)


with tempfile.TemporaryDirectory(dir=os.getcwd()) as home:
    repo = os.path.join(home, "repo")
    env = dict(PATH=home + ":" + os.environ["PATH"], HOME=home, TERM="xterm",
               GIT_CONFIG_NOSYSTEM="1", NO_COLOR="1")
    subprocess.run(["git", "init", "-q", repo], env=env, check=True)
    master, slave = pty.openpty()
    termios.tcsetwinsize(slave, (20, 72))
    child = subprocess.Popen(["./signkit", "--repo", repo], env=env,
                             stdin=slave, stdout=slave, stderr=slave)
    try:
        expect(b"Signing Off")
        press(b"\r", b"SIGNING_DISABLED")
        press(b"\r", b"Setup SSH")
        press(b"2\r", b"No explicit signing settings")
        press(b"\x1b", b"Setup SSH")
        subprocess.run(["git", "-C", repo, "config", "user.email", "local@example.invalid"],
                       env=env, check=True)
        press(b"2\r", b"local@example.invalid  (local)")
        press(b"\r", b"Setup SSH")
        press(b"3\r", b"OpenPGP home unavailable")
        press(b"\r", b"Setup SSH")
        press(b"?", b"Git signing toolkit")
        press(b"\x1b[B" * 20, b"Only verify creates")
        press(b"\r", b"Setup SSH")
        press(b"9\r", b"No changes.")
        press(b"\r", b"Setup SSH")
        Path(home, ".gnupg").mkdir()
        key = "A" * 40
        for tool in ["gpg", "ssh-keygen", "ssh-add"]:
            script = Path(home, tool)
            script.write_text(f"""#!/bin/sh
case "$1" in
-L)
    echo 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
    exit 0;;
--no-options)
    echo 'sec:u:255:22:123:1::::::s:::+:'
    echo 'fpr:::::::::{key}:'
    echo 'uid:::::::::Example <local@example.invalid>:'
    exit 0;;
esac
echo "native $*"
read -r answer
test "$answer" = ok
""")
            script.chmod(0o700)
        down = b"\x1b[B"
        press(b"1\r", b"Next steps")
        press(b"f", b"Setup OpenPGP")
        press(b"\r", b"local@example.invalid")
        press(b"\r", b"Apply changes")
        press(b"\r", b"Signing Off")
        assert key not in Path(repo, ".git/config").read_text()
        press(b"p\r", b"Create profile")
        press(b"\r", b"Profile name")
        press(b"work\r", b"Choose a key type")
        press(b"\r", b"Primary signing key")
        press(b"\r", b"Save profile")
        press(down + b"\r", b"Profile saved.")
        press(b"\r", b"Signing Off")
        press(b"p\r", b"work")
        press(down + b"\r", b"Apply changes")
        press(down + b"\r", b"Applied.")
        press(b"\r", b"Signing On")
        press(b"8\r", b"Sign and verify")
        press(b"\r", b"Signing On")
        press(b"7\r", b"Restore configuration")
        press(down + b"\r", b"Applied.")
        press(b"\r", b"Signing Off")
        press(b"6\r", b"ssh-ed25519")
        press(b"\r", b"SHA256:")
        press(b"\x1b", b"Signing Off")
        press(b"g\r", b"Choose a key type")
        press(down + b"\r", b"Run ssh-keygen")
        press(down + b"\r", b"native -t ed25519")
        assert termios.tcgetattr(slave)[3] & termios.ICANON
        press(b"ok\n", b"Key generated.")
        press(b"\r", b"Signing Off")
        press(b"i\r", b"Choose a key type")
        press(b"\r", b"Path to a trusted")
        path = Path(home, "test key")
        path.touch()
        press(os.fsencode(path) + b"\r", b"Run gpg")
        press(down + b"\r", b"native --import")
        press(b"ok\n", b"Key imported.")
        press(b"\r", b"Signing Off")
        press(b"g\r", b"Choose a key type")
        press(b"\r", b"Run gpg")
        press(down + b"\r", b"native --full-generate-key")
        press(b"cancel\n", b"Native key command failed")
        press(b"\r", b"Signing Off")
        termios.tcsetwinsize(slave, (14, 36))
        child.send_signal(signal.SIGWINCH)
        expect(b"Signing Off")
        press(b"5\r", b"Choose a signing key")
        press(b"\r", b"Review/choose")
        press(down + b"\r", b"Signing Off")
        assert key not in Path(repo, ".git/config").read_text()
        press(b"q", b"\x1b[?1049l")
        assert child.wait(timeout=3) == 0
        assert termios.tcgetattr(slave)[3] & termios.ICANON
    finally:
        if child.poll() is None:
            child.kill()
            child.wait()
        os.close(master)
        os.close(slave)
