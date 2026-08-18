# GitHub ownership handoff

This package is Git-ready but intentionally contains no `.git` directory or personal remote. Decide the Kent State-owned destination before publishing it.

## Preferred setup

Create a private repository under the institution-approved GitHub organization, then initialize this folder as its first clean history:

```bash
git init
git branch -M main
git add .
git commit -m "Initial GA email production workbench"
git remote add origin https://github.com/KSU-ORG/email_production.git
git push -u origin main
```

Replace `KSU-ORG` with the approved organization. Use the GA's normal organization identity and SSO flow; do not copy someone else's personal SSH configuration or deploy key.

## If an older repository will be retained

The repository owner can either:

- Transfer it to the approved organization, preserving issues, pull requests, releases, and settings; or
- Keep the older repository as an archive and publish this package as a new clean repository.

Transfer requires administrator access and permission to create repositories in the destination organization. Review GitHub's current transfer requirements before acting: <https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository>.

## Access model

- Prefer organization membership, teams, SSO, and least-privilege repository roles for people.
- Do not share personal access tokens or private SSH keys.
- A deploy key is repository-scoped but is still a private credential. Do not copy one from another workstation. GitHub recommends a GitHub App when stronger control is needed: <https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys>.
- Keep the repository private until Kent State confirms that public-page source and brand assets may be published.

## Before the first push

```bash
python3 tools/privacy_audit.py .
git status --short
git diff --cached --check
```

Manually confirm that the staged tree contains no wireframes, recipient lists, exports, screenshots, `.env` files, keys, browser captures, or personal account names.

If a real secret was ever committed, revoke or rotate it first. A later deletion commit does not erase history. GitHub's current cleanup guidance is here: <https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository>.
