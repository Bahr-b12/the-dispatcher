"""Bundle src/ into one self-contained HTML file: DispatchDuel.html (double-click to run)."""
import pathlib
root = pathlib.Path(__file__).parent
src = root / "src"
html = (src / "index.html").read_text(encoding="utf-8")
html = html.replace('<link rel="stylesheet" href="style.css">',
                    "<style>\n" + (src / "style.css").read_text(encoding="utf-8") + "\n</style>")
for name in ["solver.js", "samples.js", "app.js"]:
    html = html.replace(f'<script src="{name}"></script>',
                        "<script>\n" + (src / name).read_text(encoding="utf-8") + "\n</script>")
(root / "DispatchDuel.html").write_text(html, encoding="utf-8")
print("wrote", root / "DispatchDuel.html", len(html), "bytes")
