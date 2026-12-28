"""Build the same portable game for local testing and GitHub Pages."""

from pathlib import Path
from shutil import copyfile

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "src/tradecraft_graph/web"
SITE = ROOT / "dist/site"
FILES = (
    "index.html",
    "controller.css",
    "controller.js",
    "rules.js",
    "play.js",
    "input.js",
    "style.css",
    "mark.svg",
    "ball.webp",
    "masks.webp",
)


def build() -> None:
    SITE.mkdir(parents=True, exist_ok=True)
    extra = {p.name for p in SITE.iterdir()} - set(FILES) - {".nojekyll", ".git"}
    if extra:
        raise SystemExit(f"Remove unexpected build files before publishing: {sorted(extra)}")
    for name in FILES:
        copyfile(WEB / name, SITE / name)
    (SITE / ".nojekyll").write_bytes(b"# Static game\n")
    print(f"Portable site ready in {SITE}")


if __name__ == "__main__":
    build()
