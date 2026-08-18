#!/usr/bin/env python3
"""Create an isolated, Git-ignored email project folder."""

from __future__ import annotations

import argparse
import re
from pathlib import Path


PROJECT_ID_RE = re.compile(r"^[0-9]{2}[A-Z]{3}[0-9]{3}$")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project_id", help="Kent State project ID, for example 27ABC001")
    parser.add_argument("--name", default="", help="Human-readable mailing name")
    parser.add_argument(
        "--root",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "work",
        help="Project parent directory (default: email/work)",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    project_id = args.project_id.strip().upper()
    if not PROJECT_ID_RE.fullmatch(project_id):
        raise SystemExit("Project ID must match NNAAANNN, for example 27ABC001.")

    project = args.root.expanduser().resolve() / project_id
    if project.exists():
        raise SystemExit(f"Refusing to overwrite existing project: {project}")

    (project / "source").mkdir(parents=True)
    (project / "reference").mkdir()

    name = args.name.strip() or "TBD"
    (project / "README.md").write_text(
        f"""# {project_id} — {name}

## Sources

- Wireframe/brief: `source/`
- Approved reference: `reference/`

## Envelope

- Sender: TBD
- Reply-to: TBD
- Subject: TBD
- Slate preheader: TBD

## Build

- Output: `{project_id}.html`
- QA: `python3 ../../tools/email_qa.py {project_id}.html`

## Handoff notes

- TBD
""",
        encoding="utf-8",
    )
    (project / "OPEN_ITEMS.md").write_text(
        "# Open items\n\n- [ ] Confirm source files and envelope fields.\n",
        encoding="utf-8",
    )
    (project / f"{project_id}.html").write_text(
        "<!-- Build from ../../modules/. Keep this file out of Git until reviewed. -->\n",
        encoding="utf-8",
    )

    print(project)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
