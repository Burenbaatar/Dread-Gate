"""Compares every word of the site's text with the original Word and PDF files."""
import pathlib
import re
import shutil
import subprocess
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from docx_to_content import ROOT, paragraphs  # noqa: E402

EXPECT = {"horio": 8, "ta-hoyor": 11, "us-irlee": 8, "gerlee-buu-untraa": 16}


def words(text):
    return re.sub(r"\s+", " ", text).split()


def from_word(path):
    items = list(paragraphs(path))
    first = next(i for i, (s, _) in enumerate(items) if s == "Heading2")
    return " ".join("".join(t for t, _ in r) for _, r in items[first:])


def from_pdf(path):
    """Read with pdftotext, not with the library that made text.md, so the two check each other."""
    if not shutil.which("pdftotext"):
        return None
    raw = subprocess.run(["pdftotext", "-enc", "UTF-8", str(path), "-"], capture_output=True, check=True).stdout.decode("utf-8")
    pages = [p.strip() for p in raw.split("\f") if p.strip()]
    pages = [re.sub(rf"\n\s*{n}$", "", p) for n, p in enumerate(pages, 1)]
    return pages[0].split("\n", 1)[1] + "\n" + "\n".join(pages[1:])


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ok = True
    for name, chapters in EXPECT.items():
        word = ROOT / "art/source/text" / f"{name}.docx"
        source = from_word(word) if word.exists() else from_pdf(word.with_suffix(".pdf"))
        if source is None:
            print("SKIP", name, "(pdftotext is not installed)")
            ok = False
            continue
        want = words(source)
        raw = (ROOT / "content/stories" / name / "text.md").read_text(encoding="utf-8")
        blocks = raw.strip().split("\n\n")
        plain = [re.sub(r"^(## |> )", "", b).replace("\\\n", "\n").replace("*", "") for b in blocks]
        got = words(" ".join(plain))
        want = words(" ".join(want).replace("*", ""))
        n = sum(b.startswith("## ") for b in blocks)
        good = want == got and n == chapters
        ok &= good
        print(("OK  " if good else "FAIL"), name, f"{len(got)}/{len(want)} words, {n}/{chapters} chapters")
        if want != got:
            for i, (a, b) in enumerate(zip(want, got)):
                if a != b:
                    print("   first difference at", i, want[i - 3:i + 4], got[i - 3:i + 4])
                    break
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
