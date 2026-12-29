"""Run with python3 tests/menu.py after bun run build on Linux."""
import os
import pty
import select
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
    env = dict(PATH=os.environ["PATH"], HOME=home, TERM="xterm",
               GIT_CONFIG_NOSYSTEM="1", NO_COLOR="1")
    subprocess.run(["git", "init", "-q", repo], env=env, check=True)
    master, slave = pty.openpty()
    termios.tcsetwinsize(slave, (20, 72))
    child = subprocess.Popen(["./signkit", "--repo", repo], env=env,
                             stdin=slave, stdout=slave, stderr=slave)
    try:
        expect(b"Setup SSH")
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
        press(b"q", b"\x1b[?1049l")
        assert child.wait(timeout=3) == 0
        assert termios.tcgetattr(slave)[3] & termios.ICANON
    finally:
        if child.poll() is None:
            child.kill()
            child.wait()
        os.close(master)
        os.close(slave)
