# Email production patterns

## Brand baseline

| Element | Value |
|---|---|
| Kent blue | `#003976` |
| Gold | `#EFAB00` |
| Mid-blue | `#4994CB` |
| Light gray | `#EAE9E5` |
| Body text | `#101010` |
| Font stack | Open Sans, Arial, sans-serif |

The supplied wireframe and approved unit template remain authoritative when they specify a variation.

## Headline baseline

| Module | Headline |
|---|---|
| Featured story | 34px bold |
| Hero story | 24px bold, centered |
| Story block | 24px bold |
| Section divider | 20px bold |

## CTA parity

An email CTA is one conceptual button rendered twice:

- VML for Outlook desktop.
- HTML table/anchor for other clients.

Both versions must carry the same visible label, URL, colors, dimensions, and alignment. Update them together.

## Outlook spacing

Avoid an empty `<p>` as a spacer. Use a table row with an explicit `height`, `font-size`, `line-height`, and `mso-line-height-rule:exactly`. If a heading's natural margins are reset, add the intended gap explicitly.

## Inline links

Use all of these for cross-client reliability:

```html
<a href="URL" style="color:#003976; text-decoration:underline !important; font-weight:bold;"><strong><u>link text</u></strong></a>
```

## Liquid

Slate's Liquid dialect is not assumed to equal Shopify Liquid. Match approved production precedent. Do not introduce a filter or expression merely because a generic Liquid parser accepts it.

## Format-specific divider rule

- Event and one-off formats may use the hosted gold or unit-colored divider image.
- Personalized eFlash/newsletter formats may use their approved coded section-divider module.

Follow the format's canonical module and wireframe rather than applying one divider rule universally.
