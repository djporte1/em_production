# Manual email QA checklist

Complete after automated QA.

## Source fidelity

- [ ] Copy and paragraph grouping match the approved source exactly.
- [ ] Names, titles, dates, times, locations, amounts, and credentials are verified.
- [ ] Day of week matches the date.
- [ ] Every image filename and link came from the source; none were guessed.
- [ ] Visible URL text and actual `href` were compared.
- [ ] Sender, reply-to, subject, and Slate preheader are recorded separately.

## Structure and Outlook

- [ ] Canonical modules were used without simplifying their table structure.
- [ ] Every CTA has matching VML and standard versions.
- [ ] CTA labels, URLs, colors, and alignment match across versions.
- [ ] Explicit table-row spacers are used instead of empty paragraphs.
- [ ] Featured content is constrained inside the canonical rails.
- [ ] Conditional comments and tags are balanced.
- [ ] DIA messages use the DIA wrapper/footer nesting pattern.

## Content and accessibility

- [ ] The hidden HTML preheader is empty.
- [ ] Every informative image has descriptive alt text.
- [ ] Decorative images use `alt=""` deliberately.
- [ ] Inline links are bold, underlined, and understandable out of context.
- [ ] Lists use `<ul>`/`<ol>` and `<li>` elements.
- [ ] Heading order and link labels make sense without visual context.
- [ ] Color contrast and font sizes are suitable.

## Links and images

- [ ] No `href="#"`, TODO, TBD, example-only, Google redirect, or Safe Links URL remains.
- [ ] No UTM parameters were added to source HTML.
- [ ] Image links point to the intended destinations.
- [ ] Hosted images resolve and display at intended dimensions.
- [ ] A header is not duplicated inside and above a featured image.
- [ ] One-off versus newsletter footer-image behavior matches the brief.

## Personalization and audience

- [ ] Only approved Slate merge fields remain.
- [ ] Liquid syntax has approved precedent or was tested in Slate.
- [ ] Every audience variant was rendered and compared.
- [ ] Suppression, external lists, seed lists, and targeting remain Slate-side tasks unless explicitly documented.
- [ ] No recipient or routing list is embedded in the HTML or repository.

## Visual and delivery review

- [ ] Desktop render reviewed near 900px.
- [ ] Mobile render reviewed near 390px with no horizontal overflow.
- [ ] Images, buttons, footer, and stacked columns were visually inspected.
- [ ] Email on Acid or the approved client test was completed when required.
- [ ] Open items are listed in the handoff; nothing was silently assumed.
