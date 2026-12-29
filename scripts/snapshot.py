"""Create and verify a source snapshot, or restore one into an empty directory."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXCLUDED = {".git", ".venv", "node_modules", "__pycache__", "dist", "BACKUPS",
            "RELEASE", "outputs", "work", "data"}


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def create(destination: Path) -> None:
    destination.mkdir(parents=True, exist_ok=False)
    hashes = {}
    for parent, directories, names in os.walk(ROOT):
        directories[:] = [name for name in directories if name not in EXCLUDED]
        for name in names:
            path = Path(parent) / name
            if name == ".env" or path.suffix == ".pyc":
                continue
            rel = path.relative_to(ROOT)
            target = destination / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(path, target)
            hashes[str(rel)] = sha256(target)
    database = ROOT / "backend/data/game.sqlite3"
    if database.exists():
        target = destination / database.relative_to(ROOT)
        target.parent.mkdir(parents=True, exist_ok=True)
        with sqlite3.connect(f"file:{database.as_posix()}?mode=ro", uri=True) as source:
            with sqlite3.connect(target) as copy:
                source.backup(copy)
        hashes[str(database.relative_to(ROOT))] = sha256(target)
    manifest = {"created": datetime.now(timezone.utc).isoformat(), "sha256": hashes}
    (destination / "snapshot.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    verify(destination)


def verify(snapshot: Path) -> None:
    manifest = json.loads((snapshot / "snapshot.json").read_text(encoding="utf-8"))
    for name, expected in manifest["sha256"].items():
        if sha256(snapshot / name) != expected:
            raise ValueError(f"Hash mismatch: {name}")


def restore(snapshot: Path, destination: Path) -> None:
    verify(snapshot)
    if destination.exists() and any(destination.iterdir()):
        raise ValueError("Restore destination must be empty")
    destination.mkdir(parents=True, exist_ok=True)
    manifest = json.loads((snapshot / "snapshot.json").read_text(encoding="utf-8"))
    for name, expected in manifest["sha256"].items():
        target = destination / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(snapshot / name, target)
        if sha256(target) != expected:
            raise ValueError(f"Restore mismatch: {name}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("create", "verify", "restore"))
    parser.add_argument("snapshot", type=Path)
    parser.add_argument("--destination", type=Path)
    args = parser.parse_args()
    if args.action == "create":
        create(args.snapshot.resolve())
    elif args.action == "verify":
        verify(args.snapshot.resolve())
    else:
        if args.destination is None:
            parser.error("--destination is required for restore")
        restore(args.snapshot.resolve(), args.destination.resolve())
