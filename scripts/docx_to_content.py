"""Turns the three Word files in art/source/text into plain text the site reads.

One block per paragraph, blank line between blocks.
  ## text    chapter (Heading2)
  > text     quote
  *text*     italic run
  \\n         a line break inside a paragraph is kept as a trailing backslash
Nothing in the wording is changed. scripts/check_text.py proves it.
"""
import pathlib
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def paragraphs(path):
    """Yields (style, [(text, italic)]) for every non-empty paragraph."""
    with zipfile.ZipFile(path) as z:
        body = ET.fromstring(z.read("word/document.xml")).find(W + "body")
    for p in body.iter(W + "p"):
        ppr = p.find(W + "pPr")
        style = ""
        if ppr is not None and ppr.find(W + "pStyle") is not None:
            style = ppr.find(W + "pStyle").get(W + "val")
        runs = []
        for r in p.iter(W + "r"):
            rpr = r.find(W + "rPr")
            it = rpr is not None and rpr.find(W + "i") is not None and rpr.find(W + "i").get(W + "val") not in ("0", "false")
            text = ""
            for el in r:
                if el.tag == W + "t":
                    text += el.text or ""
                elif el.tag in (W + "br", W + "cr"):
                    text += "\n"
                elif el.tag == W + "tab":
                    text += " "
            if text:
                if runs and runs[-1][1] == it:
                    runs[-1][0] += text
                else:
                    runs.append([text, it])
        if "".join(t for t, _ in runs).strip():
            yield style, runs


def to_block(style, runs):
    out = ""
    for text, it in runs:
        core = text.strip()
        if it and core and style != "Quote":
            lead = text[: len(text) - len(text.lstrip())]
            tail = text[len(text.rstrip()):]
            out += f"{lead}*{core}*{tail}"
        else:
            out += text
    out = out.strip()
    out = re.sub(r"[ \t]*\n[ \t]*", "\\\\\n", out)
    if style == "Heading2":
        return "## " + out
    if style == "Quote":
        return "> " + out
    return out


def main():
    src = ROOT / "art/source/text"
    for name in ("horio", "ta-hoyor", "gerlee-buu-untraa"):
        items = list(paragraphs(src / f"{name}.docx"))
        first = next(i for i, (s, _) in enumerate(items) if s == "Heading2")
        front = [("".join(t for t, _ in r)).strip() for _, r in items[:first]]
        blocks = [to_block(s, r) for s, r in items[first:]]
        dest = ROOT / "content/stories" / name / "text.md"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text("\n\n".join(blocks) + "\n", encoding="utf-8", newline="\n")
        print(name, "chapters", sum(b.startswith("## ") for b in blocks), "blocks", len(blocks))
        for f in front:
            print("   front:", f[:160].replace("\n", " / "))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
