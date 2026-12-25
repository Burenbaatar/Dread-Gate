"""Turns art/source/text/us-irlee.pdf into content/stories/us-irlee/text.md.

Same format as docx_to_content.py. Needs pdfplumber. Nothing in the wording is changed.
A PDF has no paragraphs, only lines, so they are rebuilt from the gap between lines;
where a page ends, the line is continued if the next word would not have fitted on it.
"""
import pathlib
import sys

import pdfplumber

ROOT = pathlib.Path(__file__).resolve().parent.parent
RIGHT = 415.5       # right edge of the text column
STEP = 19.5         # lines closer than this belong to one paragraph
# page breaks where the last line was full, checked by reading them: True = same paragraph
BY_HAND = {}


def lines(path):
    """(page, text, size, top, right edge, width of the first word) without page numbers."""
    out = []
    with pdfplumber.open(path) as pdf:
        for n, page in enumerate(pdf.pages, 1):
            for l in page.extract_text_lines(return_chars=True):
                if l["top"] > 625 and l["text"].strip() == str(n):
                    continue
                ch = l["chars"]
                word = len(l["text"].split()[0]) - 1     # the line's characters come without spaces
                out.append((n, l["text"].strip(), ch[0]["size"], l["top"], l["x1"], ch[word]["x1"] - ch[0]["x0"], {c["fontname"].split("-")[-1] for c in ch}))
    return out


def blocks(path, log=None):
    res, prev = [], None
    for ln in lines(path):
        n, text, size, top, x1, word, _ = ln
        if size > 24:           # the title
            continue
        if size > 16:
            res.append("## " + text)
            prev = None
            continue
        if prev is None or text == "ТӨГСӨВ":
            res.append(text)
        elif prev[0] == n:
            if top - prev[3] < STEP:
                res[-1] += " " + text
            else:
                res.append(text)
        else:
            fits = prev[4] + 3.3 + word < RIGHT
            ends = prev[1][-1] in ".!?…»"
            same = not text.startswith("—") and not (fits and ends)
            if same and ends and not fits:
                same = BY_HAND.get(n, True)
                if log is not None:
                    log.append((n, same, prev[1], text))
            if same:
                res[-1] += " " + text
            else:
                res.append(text)
        prev = ln
    return res


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    log = []
    src = ROOT / "art/source/text/us-irlee.pdf"
    b = blocks(src, log)
    dest = ROOT / "content/stories/us-irlee/text.md"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text("\n\n".join(b) + "\n", encoding="utf-8", newline="\n")
    print("chapters", sum(x.startswith("## ") for x in b), "blocks", len(b))
    if "-v" in sys.argv:
        print({f for l in lines(src) for f in l[6]})
        for l in log:
            print(l)
