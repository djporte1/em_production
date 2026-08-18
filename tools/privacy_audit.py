#!/usr/bin/env python3
"""Fail closed on common secrets, personal configuration, and unsafe package contents."""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path


TEXT_EXTENSIONS = {
    "", ".css", ".html", ".js", ".json", ".lock", ".md", ".mjs",
    ".py", ".sh", ".txt", ".xml", ".xslt", ".yaml", ".yml",
}

ALLOWED_ROLE_EMAILS = {
    "alumni@kent.edu",
    "thegoldenflashesclub@kent.edu",
}

SECRET_PATTERNS = [
    ("private-key", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")),
    ("github-token", re.compile(r"\b(?:ghp|github_pat)_[A-Za-z0-9_]{20,}\b")),
    ("openai-key", re.compile(r"\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b")),
    ("slack-token", re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}\b")),
    ("aws-key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("live-payment-key", re.compile(r"\bpk_live_[A-Za-z0-9]{12,}\b")),
    ("password-assignment", re.compile(r"(?i)\b(password|passwd|secret|api[_-]?key|access[_-]?token)\s*[:=]\s*[\"'][^\"']{8,}[\"']")),
]


def is_text(path: Path) -> bool:
    return path.suffix.lower() in TEXT_EXTENSIONS


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", nargs="?", type=Path, default=Path.cwd())
    args = parser.parse_args()
    root = args.root.expanduser().resolve()

    failures: list[str] = []
    warnings: list[str] = []
    file_count = 0

    forbidden_names = {".git", "node_modules", "__MACOSX"}
    forbidden_files = {".env", ".credentials", ".npmrc"}

    for path in sorted(root.rglob("*")):
        rel = path.relative_to(root)
        if any(part in forbidden_names for part in rel.parts):
            failures.append(f"forbidden path: {rel}")
            continue
        if not path.is_file():
            continue
        file_count += 1

        if path.name in forbidden_files or path.suffix.lower() in {".pem", ".p12"}:
            failures.append(f"credential-like file: {rel}")
        if path.suffix.lower() in {".zip", ".tar", ".gz", ".7z"}:
            failures.append(f"nested archive hides review surface: {rel}")
        if not is_text(path):
            continue

        try:
            text = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            warnings.append(f"non-UTF8 text-like file: {rel}")
            continue

        for label, pattern in SECRET_PATTERNS:
            if pattern.search(text):
                failures.append(f"{label}: {rel}")

        if re.search(r"/Users/[A-Za-z0-9._-]+/|[A-Za-z]:\\Users\\[A-Za-z0-9._-]+\\", text):
            failures.append(f"machine-specific user path: {rel}")

        for match in re.finditer(r"\b[A-Z0-9._%+-]+@kent\.edu\b", text, flags=re.IGNORECASE):
            address = match.group(0).lower()
            if address not in ALLOWED_ROLE_EMAILS:
                failures.append(f"unapproved Kent email address {address}: {rel}")

        if re.search(r"(?i)[?&](token|session|auth|signature|sig)=([^&\s\"']+)", text):
            failures.append(f"credential-like URL parameter: {rel}")

        if re.search(r"\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b", text, flags=re.IGNORECASE):
            warnings.append(f"UUID/GUID present; confirm it is structural and public: {rel}")

    print(f"Scanned {file_count} files under {root}")
    for item in sorted(set(warnings)):
        print(f"WARN {item}")
    for item in sorted(set(failures)):
        print(f"FAIL {item}")
    if failures:
        print(f"RESULT FAIL ({len(set(failures))} unique failure(s))")
        return 1
    print(f"RESULT PASS ({len(set(warnings))} warning(s) for manual review)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
