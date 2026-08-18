# Email production workbench

Use this area to turn an approved wireframe or brief into Slate-ready HTML.

## Folders

- `modules/` — canonical email-safe building blocks. Copy; do not edit them during a project.
- `examples/` — synthetic, non-production examples showing current structure.
- `docs/` — workflow, patterns, and manual QA.
- `tools/` — project scaffolding and automated QA.
- `work/` — ignored local project folders.

## Start a project

From the repository root:

```bash
python3 email/tools/new_project.py 27ABC001 --name "Example mailing"
```

Place the supplied brief/wireframe and any approved reference in the new folder. Build `email/work/27ABC001/27ABC001.html`, then run:

```bash
python3 email/tools/email_qa.py email/work/27ABC001/27ABC001.html
```

Automated QA catches common structural hazards; it does not replace copy comparison, link review, visual inspection, or Email on Acid testing.
