#!/usr/bin/env python3
"""Assemble a disposable Scorecard project without modifying either Git dependency."""

import os
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
X4 = ROOT / "apps/x4"
UPSTREAM = ROOT / "dependencies/crosspoint"
OUTPUT = ROOT / "build/x4"
MARKER = ".golf-dept-generated"
# Both checkout-index and git apply can convert line endings when writing files.
GIT_LF = ("-c", "core.autocrlf=false", "-c", "core.eol=lf")


def git(repo, *args):
    return subprocess.check_output(["git", "-C", repo, *args], text=True).strip()


def export_dependency(parent, name, target):
    source = parent / name
    if not (source / ".git").exists():
        raise SystemExit(f"Missing {source}. Run make deps first.")
    # The outer pin can be an upgrade staged for testing. Nested pins belong to that exact commit.
    expected = git(parent, "rev-parse", f":{name}" if parent == ROOT else f"HEAD:{name}")
    if git(source, "rev-parse", "HEAD") != expected:
        raise SystemExit(f"{source} is not at the pinned revision {expected}.")
    if git(source, "status", "--porcelain", "--untracked-files=no", "--ignore-submodules=all"):
        raise SystemExit(f"Tracked files modified in {source}. Put downstream changes in apps/x4.")
    git(source, *GIT_LF, "checkout-index", "--all", f"--prefix={target}{os.sep}")
    print(f"{name}: {expected}")


def insert_before(path, marker, fragment, separator=b""):
    data = path.read_bytes()
    if data.count(marker) != 1:
        raise SystemExit(f"Check the integration point in {path.name}: {marker!r}")
    path.write_bytes(data.replace(marker, fragment.read_bytes() + separator + marker))


def copy_sources(source, target):
    for path in source.rglob("*"):
        if not path.is_file() or path.name == ".DS_Store" or ".local" in path.name:
            continue
        dest = target / path.relative_to(source)
        if dest.exists():
            raise SystemExit(f"Upstream already owns {dest}; resolve the collision explicitly.")
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, dest)


def assemble(project):
    export_dependency(ROOT, "dependencies/crosspoint", project)
    export_dependency(UPSTREAM, "freeink-sdk", project / "freeink-sdk")
    # Do not let git apply discover the monorepo above this temporary project.
    env = dict(os.environ, GIT_CEILING_DIRECTORIES=str(project.parent))
    patches = sorted((X4 / "patches").glob("*.patch"))
    if not patches:
        raise SystemExit("No CrossPoint integration patches found.")
    subprocess.run(["git", *GIT_LF, "apply", *patches], cwd=project, env=env, check=True)
    insert_before(project / "platformio.ini", b"\n[env:gh_release]\n", X4 / "platformio.golf.ini", b"\n")
    english = "lib/I18n/translations/english.yaml"
    insert_before(project / english, b'\nSTR_HOME_SHORTCUT: "Home"\n', X4 / english)
    for directory in ("src", "test"):
        copy_sources(X4 / directory, project / directory)
    copy_sources(ROOT / "apps/web/r", project / "site/r")
    copy_sources(ROOT / "shared/fixtures/qr", project / "test/golf_qr/fixtures")
    examples = project / "docs/golf/examples"
    copy_sources(ROOT / "shared/courses", examples)
    shutil.copy2(ROOT / "shared/fixtures/index-legacy-mixed-schema.csv", examples)
    shutil.copy2(ROOT / "tools/sync_golf_report_labels.py", project / "scripts")
    (project / MARKER).write_bytes(b"Disposable build tree. Edit apps/x4, not this directory.\n")


def main():
    if OUTPUT.parent.is_symlink() or OUTPUT.is_symlink() or (OUTPUT.exists() and not (OUTPUT / MARKER).is_file()):
        raise SystemExit(f"Refusing to replace unmanaged path: {OUTPUT}")
    OUTPUT.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=OUTPUT.parent) as tmp:
        project = Path(tmp) / "project"
        project.mkdir()
        assemble(project)
        # Keep PlatformIO's package cache but never mix stale sources into a new build.
        if OUTPUT.exists():
            previous = Path(tmp) / "previous"
            OUTPUT.rename(previous)
            try:
                project.rename(OUTPUT)
            except OSError:
                previous.rename(OUTPUT)
                raise
            if (previous / ".pio").is_dir():
                (previous / ".pio").rename(OUTPUT / ".pio")
        else:
            project.rename(OUTPUT)
    print(f"Scorecard project: {OUTPUT}")


if __name__ == "__main__":
    main()
