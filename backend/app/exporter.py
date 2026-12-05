"""Export des présentations : PPTX (python-pptx) et PDF (conversion LibreOffice)."""
import shutil
import subprocess
import tempfile
from io import BytesIO
from pathlib import Path

from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt

from . import config
from .templates_data import get_template


class ExportError(RuntimeError):
    pass


def _rgb(hex_color: str) -> RGBColor:
    return RGBColor.from_string(hex_color.lstrip("#").upper()[:6])


def _text(sl, x, y, w, h, text, t, size=18, bold=False, italic=False, color=None,
          align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP):
    box = sl.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = str(text or "")
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.name = "Georgia" if t["font"] == "serif" else "Arial"
    run.font.color.rgb = _rgb(color or t["fg"])
    return box


def _bullets(sl, x, y, w, h, items, t, size=18):
    box = sl.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = True
    for k, item in enumerate(items or []):
        p = tf.paragraphs[0] if k == 0 else tf.add_paragraph()
        p.space_after = Pt(10)
        run = p.add_run()
        run.text = f"•  {item}"
        run.font.size = Pt(size)
        run.font.color.rgb = _rgb(t["fg"])
    return box


def _accent_bar(sl, x, y, t):
    bar = sl.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(0.9), Inches(0.07))
    bar.fill.solid()
    bar.fill.fore_color.rgb = _rgb(t["ac"])
    bar.line.fill.background()


def _outline_box(sl, x, y, w, h, t):
    box = sl.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    box.fill.background()
    box.line.color.rgb = _rgb(t["ac"])
    return box


def _header(sl, s, t):
    _text(sl, 0.8, 0.45, 11.7, 0.9, s.get("title"), t, size=30, bold=True)
    _accent_bar(sl, 0.8, 1.4, t)


def _render(sl, s: dict, t: dict, deck: dict, index: int, total: int):
    kind = s["type"]
    if kind == "title":
        _text(sl, 0.8, 1.9, 11.7, 0.4, (s.get("kicker") or "").upper(), t, size=12, bold=True, color=t["ac"])
        _text(sl, 0.8, 2.3, 11.7, 1.6, s.get("title"), t, size=44, bold=True)
        _accent_bar(sl, 0.8, 4.05, t)
        _text(sl, 0.8, 4.3, 10, 0.7, s.get("subtitle"), t, size=20, color=t["mu"])
        _text(sl, 0.8, 6.3, 10, 0.4, deck.get('author', 'SmartDeck AI'),
              t, size=12, color=t["mu"])
        return
    if kind == "closing":
        _text(sl, 0.8, 2.3, 11.7, 1.4, s.get("title"), t, size=48, bold=True, align=PP_ALIGN.CENTER)
        _accent_bar(sl, 6.2, 3.8, t)
        _text(sl, 0.8, 4.1, 11.7, 0.7, s.get("subtitle"), t, size=22, color=t["mu"], align=PP_ALIGN.CENTER)
        return
    if kind == "quote":
        _text(sl, 0.8, 1.3, 11.7, 0.4, (s.get("title") or "").upper(), t, size=12, bold=True, color=t["ac"])
        _text(sl, 0.8, 2.8, 10.5, 2, f"“{s.get('quote', '')}”", t, size=32, bold=True, italic=True)
        _text(sl, 0.8, 5.0, 10, 0.5, f"— {s.get('author', '')}", t, size=16, color=t["mu"])
    else:
        _header(sl, s, t)
        if kind == "agenda":
            for k, item in enumerate(s.get("bullets") or []):
                col, row = k % 2, k // 2
                x = 0.8 + col * 6
                y = 1.9 + row * 1.25
                _text(sl, x, y, 0.9, 0.9, f"{k + 1:02d}", t, size=24, bold=True, color=t["ac"])
                _text(sl, x + 0.9, y, 4.7, 0.9, item, t, size=18, bold=True, anchor=MSO_ANCHOR.MIDDLE)
        elif kind == "chart":
            chart_data = CategoryChartData()
            chart_data.categories = s["chart"]["labels"]
            chart_data.add_series(s.get("title", "Series"), [float(v) for v in s["chart"]["values"]])
            frame = sl.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(0.8), Inches(1.8),
                                        Inches(7.4), Inches(4.8), chart_data)
            chart = frame.chart
            chart.has_legend = False
            plot = chart.plots[0]
            plot.has_data_labels = True
            plot.gap_width = 60
            fill = plot.series[0].format.fill
            fill.solid()
            fill.fore_color.rgb = _rgb(t["ac"])
            _bullets(sl, 8.6, 2.4, 4, 3.5, s.get("bullets"), t, size=16)
        elif kind == "twocol":
            for j, key in enumerate(("left", "right")):
                x = 0.8 + j * 6.05
                _outline_box(sl, x, 1.8, 5.7, 4.8, t)
                _text(sl, x + 0.3, 2.0, 5.1, 0.6, s[key]["h"], t, size=22, bold=True, color=t["ac"])
                _bullets(sl, x + 0.3, 2.7, 5.1, 3.7, s[key]["items"], t, size=16)
        elif kind == "process":
            steps = s.get("steps") or []
            width = 11.7 / max(len(steps), 1)
            for k, step in enumerate(steps):
                cx = 0.8 + k * width + width / 2
                dot = sl.shapes.add_shape(MSO_SHAPE.OVAL, Inches(cx - 0.45), Inches(2.2), Inches(0.9), Inches(0.9))
                dot.fill.solid()
                dot.fill.fore_color.rgb = _rgb(t["ac"])
                dot.line.fill.background()
                dot.text_frame.text = str(k + 1)
                dot.text_frame.paragraphs[0].runs[0].font.size = Pt(20)
                dot.text_frame.paragraphs[0].runs[0].font.bold = True
                dot.text_frame.paragraphs[0].runs[0].font.color.rgb = _rgb(t["solid"])
                _text(sl, cx - width / 2, 3.3, width, 0.6, step["t"], t, size=18, bold=True, align=PP_ALIGN.CENTER)
                _text(sl, cx - width / 2 + 0.1, 3.9, width - 0.2, 1.2, step["d"], t, size=13,
                      color=t["mu"], align=PP_ALIGN.CENTER)
        elif kind == "stats":
            stats = s.get("stats") or []
            for k, st in enumerate(stats):
                x = 0.8 + k * 3.97
                _outline_box(sl, x, 2.2, 3.7, 3.2, t)
                _text(sl, x + 0.3, 2.6, 3.1, 1.3, st["v"], t, size=48, bold=True, color=t["ac"])
                _text(sl, x + 0.3, 3.9, 3.1, 1, st["l"], t, size=16, color=t["mu"])
        else:
            _bullets(sl, 0.8, 1.8, 11.2, 4.8, s.get("bullets"), t, size=20)
    _text(sl, 0.8, 6.9, 9, 0.35, deck.get("title", ""), t, size=10, color=t["mu"])
    _text(sl, 10.5, 6.9, 2, 0.35, f"{index + 1} / {total}", t, size=10, color=t["mu"], align=PP_ALIGN.RIGHT)


def build_pptx(deck: dict) -> bytes:
    t = get_template(deck.get("template"))
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]
    slides = deck.get("slides") or []
    for i, s in enumerate(slides):
        sl = prs.slides.add_slide(blank)
        background = sl.background.fill
        background.solid()
        background.fore_color.rgb = _rgb(t["solid"])
        _render(sl, s, t, deck, i, len(slides))
        if s.get("notes"):
            sl.notes_slide.notes_text_frame.text = s["notes"]
    buf = BytesIO()
    prs.save(buf)
    return buf.getvalue()


def build_pdf(deck: dict) -> bytes:
    soffice = shutil.which(config.SOFFICE_BIN) or shutil.which("libreoffice")
    if not soffice:
        raise ExportError("LibreOffice (soffice) est requis pour l'export PDF.")
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "deck.pptx"
        src.write_bytes(build_pptx(deck))
        subprocess.run([soffice, "--headless", "--convert-to", "pdf", "--outdir", tmp, str(src)],
                       check=True, timeout=180, capture_output=True)
        return (Path(tmp) / "deck.pdf").read_bytes()
