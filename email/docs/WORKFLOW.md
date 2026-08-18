# Email build workflow

## 1. Establish the source of truth

Before editing, identify:

- Project ID and internal mailing name.
- Wireframe or approved brief.
- Approved prior reference, if one exists.
- Sender, reply-to, subject, and Slate preheader.
- Audience, suppression, and variant requirements.
- Every image filename, link target, and CTA label.

Do not infer missing information. Record it in `OPEN_ITEMS.md` and stop that portion of the build.

## 2. Create the local project

```bash
python3 email/tools/new_project.py 27ABC001 --name "Example mailing"
```

The tool creates:

```text
email/work/27ABC001/
├── README.md
├── OPEN_ITEMS.md
├── source/
├── reference/
└── 27ABC001.html
```

Source and reference materials stay inside `email/work/`, which Git ignores.

## 3. Inventory before building

Read the wireframe end to end. Write the module order before producing HTML. Common building blocks:

1. Wrapper/header
2. Featured story
3. Section divider
4. Story tiles
5. 2x2 stories
6. Story block
7. Featured events
8. Hero story
9. Spacer
10. Footer

Use `modules/10_DIA_EVENT_INVITE.html` as the DIA nesting reference. Use `modules/11_GOLD_DIVIDER.txt` for an image divider and `modules/12_INLINE_VIDEO_BLOCK.txt` for a linked video image.

## 4. Build from canonical modules

- Copy the whole module, including Outlook conditionals, hide cells, clearing elements, and spacer rows.
- Replace placeholders with values extracted from the source.
- Preserve the canonical structure even when an older reference is structurally simpler.
- Use the reference for approved tone, copy, and image continuity—not as permission to regress the module.
- Keep the hidden HTML preheader empty. Put preview text in the Slate mailing envelope.
- Do not add a local Slate shortcut comment or a production mailing GUID to the HTML.

## 5. Current cross-client rules

- Every CTA has an Outlook VML `v:roundrect` and a standard HTML anchor with identical URL and label.
- Standard CTA: gold `#EFAB00` background and Kent blue `#003976` text unless the brief explicitly overrides it.
- Inline links are bold, underlined, and Kent blue.
- Use real `<ul><li>` lists, not text bullets or CSS-generated bullets.
- Use explicit table-row height for vertical spacing. Empty paragraphs are unreliable in Outlook.
- Featured-story text stays inside the canonical three-column rails.
- A featured image may already contain a unit header; do not add a duplicate.
- One-off messages normally omit the newsletter-only footer image unless the brief specifies it.
- Image paths come from the source verbatim, even when an older project code appears in the filename.
- Inspect both visible URL text and the anchor `href`; remove Outlook Safe Links and Google redirect wrappers.
- Do not add UTM parameters. Slate may append them.

## 6. Validate

```bash
python3 email/tools/email_qa.py email/work/27ABC001/27ABC001.html
```

Then complete `QA_CHECKLIST.md`. Render at desktop and mobile widths and perform visual inspection. Use Email on Acid when the production workflow calls for it.

## 7. Handoff

Return:

- Final HTML path.
- Sender, reply-to, subject, and preheader.
- Module count, image count, and CTA count.
- QA result.
- Every unresolved or deliberately retained placeholder.
- Any Slate-side step, suppression, image upload, or audience decision still required.

Stop before sending, scheduling, publishing, or activating.
