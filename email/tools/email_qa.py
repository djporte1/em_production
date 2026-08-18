#!/usr/bin/env python3
"""Static QA for Slate-ready HTML emails using only the Python standard library."""

from __future__ import annotations

import argparse
import html
import re
import sys
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit


@dataclass(frozen=True)
class Finding:
    level: str
    code: str
    message: str


class EmailParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.images: list[dict[str, str | None]] = []
        self.anchors: list[str] = []
        self.forms: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        tag = tag.lower()
        if tag == "img":
            self.images.append(values)
        elif tag == "a" and values.get("href") is not None:
            self.anchors.append(html.unescape(values["href"] or "").strip())
        elif tag == "form":
            self.forms.append(html.unescape(values.get("action") or "").strip())


def normalize_url(value: str) -> str:
    return html.unescape(value).replace("&amp;", "&").strip()


def inspect(path: Path) -> tuple[list[Finding], dict[str, int]]:
    findings: list[Finding] = []
    try:
        text = path.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        return [Finding("FAIL", "encoding", "File is not valid UTF-8.")], {}

    parser = EmailParser()
    try:
        parser.feed(text)
    except Exception as exc:  # HTMLParser is permissive; an exception is notable.
        findings.append(Finding("FAIL", "parse", f"HTML parser error: {exc}"))

    lower = text.lower()
    forbidden = [
        (r"utm_(source|medium|campaign|term|content)=", "utm", "UTM parameter found; do not double-stamp Slate links."),
        (r"safelinks\.protection\.outlook\.com", "safelinks", "Outlook Safe Links wrapper found."),
        (r"google\.com/url\?", "google-redirect", "Google redirect wrapper found."),
        (r"href\s*=\s*[\"']\s*#\s*[\"']", "empty-href", "Placeholder href=\"#\" found."),
        (r"href\s*=\s*[\"']\s*javascript:", "javascript-href", "javascript: link found."),
        (r"/Users/[A-Za-z0-9._-]+/|[A-Za-z]:\\Users\\[A-Za-z0-9._-]+\\", "machine-path", "Machine-specific user path found."),
        (r"<!--[\s]*SLATE SHORTCUT", "slate-shortcut", "Production Slate shortcut comment found."),
        (r"<!--[\s]*\[if\s*!mso\]\s*><-\s*-->", "broken-mso", "Corrupted non-MSO conditional comment found."),
    ]
    for pattern, code, message in forbidden:
        if re.search(pattern, text, flags=re.IGNORECASE):
            findings.append(Finding("FAIL", code, message))

    placeholder_patterns = [
        (r"\{\{\s*(PROJECT_ID|HEADLINE|SUBHEADLINE|BODY_TEXT|CTA_URL|CTA_TEXT|ALT_TEXT|IMAGE_DESCRIPTOR|DESCRIPTOR|SECTION_TITLE|EVENT_[A-Z0-9_]+|STORY[0-9]_[A-Z0-9_]+|TILE[0-9]_[A-Z0-9_]+|VIDEO_[A-Z0-9_]+)\s*\}\}", "template-placeholder", "Canonical module placeholder remains."),
        (r"\b(TODO|TBD|COMING SOON)\b", "text-placeholder", "TODO/TBD/Coming soon text remains."),
        (r"\bX{3,}\b", "xxx-placeholder", "XXX placeholder remains."),
        (r"example\.(com|org|net|invalid)", "example-domain", "Example-domain URL remains."),
    ]
    for pattern, code, message in placeholder_patterns:
        if re.search(pattern, text, flags=re.IGNORECASE):
            findings.append(Finding("FAIL", code, message))

    for index, image in enumerate(parser.images, start=1):
        if "alt" not in image:
            src = image.get("src") or "(no src)"
            findings.append(Finding("FAIL", "missing-alt", f"Image {index} has no alt attribute: {src}"))
        src = normalize_url(image.get("src") or "")
        if not src:
            findings.append(Finding("FAIL", "missing-src", f"Image {index} has an empty src."))

    vml_links = [
        normalize_url(match)
        for match in re.findall(r"<v:roundrect\b[^>]*\bhref\s*=\s*[\"']([^\"']+)[\"']", text, flags=re.IGNORECASE)
    ]
    anchor_links = {normalize_url(value) for value in parser.anchors}
    for link in vml_links:
        if link not in anchor_links:
            findings.append(Finding("FAIL", "cta-parity", f"VML CTA has no matching standard anchor: {link}"))

    vml_open = len(re.findall(r"<v:roundrect\b", text, flags=re.IGNORECASE))
    vml_close = len(re.findall(r"</v:roundrect\s*>", text, flags=re.IGNORECASE))
    if vml_open != vml_close:
        findings.append(Finding("FAIL", "vml-balance", f"VML roundrect tags are unbalanced: {vml_open} open, {vml_close} close."))

    conditional_open = len(re.findall(r"<!--\s*\[if\b", text, flags=re.IGNORECASE))
    conditional_close = len(re.findall(r"<!\[endif\]-->", text, flags=re.IGNORECASE))
    if conditional_open != conditional_close:
        findings.append(Finding("FAIL", "conditional-balance", f"MSO conditionals are unbalanced: {conditional_open} open, {conditional_close} close."))

    preheaders = re.findall(
        r"<div\b[^>]*style=[\"'][^\"']*display\s*:\s*none[^\"']*[\"'][^>]*>(.*?)</div>",
        text,
        flags=re.IGNORECASE | re.DOTALL,
    )
    for raw in preheaders:
        visible = re.sub(r"<[^>]+>", "", html.unescape(raw))
        visible = visible.replace("\u200c", "").replace("\xa0", "").strip()
        if visible:
            findings.append(Finding("FAIL", "preheader-content", "A display:none preheader-like div contains text; Slate should own preheader copy."))

    for href in parser.anchors:
        normalized = normalize_url(href)
        if not normalized:
            findings.append(Finding("FAIL", "empty-link", "Anchor with an empty href found."))
        elif normalized.startswith(("http://", "https://")):
            parsed = urlsplit(normalized)
            if not parsed.netloc:
                findings.append(Finding("FAIL", "malformed-url", f"Malformed URL: {normalized}"))

    if parser.forms:
        findings.append(Finding("WARN", "form", f"Email contains {len(parser.forms)} form element(s); most email clients do not support forms."))
    if not vml_links and re.search(r"\b(button|cta|register|rsvp|give now|learn more)\b", lower):
        findings.append(Finding("WARN", "no-vml-cta", "CTA-like language found but no Outlook VML button was detected."))

    summary = {
        "bytes": len(text.encode("utf-8")),
        "images": len(parser.images),
        "links": len(parser.anchors),
        "vml_ctas": len(vml_links),
        "merge_fields": len(re.findall(r"\{\{[^}]+\}\}", text)),
    }
    return findings, summary


def main() -> int:
    argp = argparse.ArgumentParser(description=__doc__)
    argp.add_argument("files", nargs="+", type=Path)
    args = argp.parse_args()

    exit_code = 0
    for path in args.files:
        print(f"\n{path}")
        if not path.is_file():
            print("  FAIL missing-file: not a regular file")
            exit_code = 1
            continue
        findings, summary = inspect(path)
        for finding in findings:
            print(f"  {finding.level} {finding.code}: {finding.message}")
        print("  summary: " + ", ".join(f"{key}={value}" for key, value in summary.items()))
        if any(f.level == "FAIL" for f in findings):
            print("  result: FAIL")
            exit_code = 1
        elif findings:
            print("  result: WARN")
        else:
            print("  result: PASS")
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
