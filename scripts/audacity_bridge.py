"""Import a trusted v4 render into an empty Audacity session, using mod-script-pipe."""
import json
import os
from pathlib import Path
import re
import stat
import sys
import time

from vfx_sound import STEMS


def send(pipe_in, pipe_out, command):
    line_end = "\r\n\0" if os.name == "nt" else "\n"
    pipe_in.write((command+line_end).encode("utf-8"))
    pipe_in.flush()
    lines = []
    while True:
        line = pipe_out.readline()
        if not line:
            raise RuntimeError("Audacity disconnected.")
        text = line.decode("utf-8", errors="replace").strip("\0\r\n")
        if not text and lines:
            break
        if text:
            lines.append(text)
    if not lines or "BatchCommand finished: OK" not in lines[-1]:
        raise RuntimeError(f"Audacity {command.split(':')[0]} failed: {' '.join(lines)[-240:]}")
    return "\n".join(lines[:-1]).strip()


def assemble(folder, command):
    folder = folder.resolve(strict=True)
    if re.search(r'["\x00-\x1f]', str(folder)):
        raise ValueError("Path cannot be quoted for Audacity.")
    project = folder/"session.aup3"
    if project.exists() or project.is_symlink():
        raise FileExistsError(project)
    sources = [folder/"stems"/(s+".wav") for s in STEMS]
    if any(not p.is_file() or p.resolve() != p for p in sources):
        raise ValueError("Expected the four local stems from a completed render.")
    def tracks():
        return json.loads(command("GetInfo: Type=Tracks Format=JSON"))
    if tracks() != []:
        raise ValueError("Use an empty Audacity project. No tracks were imported.")
    command("New:")
    if tracks() != []:
        raise ValueError("Audacity did not select an empty project.")
    for file in sources:
        command(f'Import2: Filename="{file}"')
    if len(tracks()) != len(STEMS):
        raise ValueError("Expected four imported tracks.")
    command(f'SaveProject2: Filename="{project}"')
    for _ in range(40):
        if project.is_file() and project.stat().st_size > 0:
            return project
        time.sleep(.1)
    raise RuntimeError("Audacity did not save the project.")


def connect(folder):
    if os.name == "nt":
        send_to, read_from = r"\\.\pipe\ToSrvPipe", r"\\.\pipe\FromSrvPipe"
    else:
        send_to = f"/tmp/audacity_script_pipe.to.{os.getuid()}"
        read_from = f"/tmp/audacity_script_pipe.from.{os.getuid()}"
        for pipe in (send_to, read_from):
            info = os.lstat(pipe)
            if not stat.S_ISFIFO(info.st_mode) or info.st_uid != os.getuid():
                raise ValueError("Expected an Audacity FIFO owned by the current user.")
    # Opening the write pipe must never create an ordinary file.
    fd = os.open(send_to, os.O_WRONLY | getattr(os, "O_BINARY", 0))
    with os.fdopen(fd, "wb") as writer, open(read_from, "rb") as reader:
        return assemble(folder, lambda cmd: send(writer, reader, cmd))


if __name__ == "__main__":
    try:
        print(connect(Path(sys.argv[1])))
    except (OSError, ValueError, RuntimeError) as error:
        sys.exit(str(error))
