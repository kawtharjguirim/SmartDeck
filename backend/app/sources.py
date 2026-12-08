"""Extraction du texte des documents importés.

- PDF : Docling (mise en page, tableaux). Si Docling n'est pas installé, repli sur pypdf.
- Images (PNG, JPG) : PaddleOCR pour le texte. L'analyse visuelle (graphiques) est faite par Qwen3-VL dans la route.
- TXT, Markdown : lecture directe.
"""
from functools import lru_cache
from io import BytesIO

from . import config

TEXT_EXTENSIONS = (".txt", ".md")
PDF_EXTENSION = ".pdf"
IMAGE_EXTENSIONS = (".png", ".jpg", ".jpeg")


class SourceError(ValueError):
    """Le document ne peut pas être lu."""


def supported(name: str) -> bool:
    return name.lower().endswith((*TEXT_EXTENSIONS, PDF_EXTENSION, *IMAGE_EXTENSIONS))


def is_image(name: str) -> bool:
    return name.lower().endswith(IMAGE_EXTENSIONS)


@lru_cache(maxsize=1)
def _docling():
    from docling.document_converter import DocumentConverter  # import lourd : chargé à la demande

    return DocumentConverter()


@lru_cache(maxsize=1)
def _paddle():
    from paddleocr import PaddleOCR  # import lourd : chargé à la demande

    # enable_mkldnn=False : oneDNN fait échouer l'exécution PIR de Paddle sous Windows (CPU).
    return PaddleOCR(lang=config.OCR_LANG, use_textline_orientation=True, enable_mkldnn=False)


def _pdf_text(name: str, data: bytes) -> str:
    try:
        from docling.datamodel.base_models import DocumentStream

        result = _docling().convert(DocumentStream(name=name, stream=BytesIO(data)))
        return result.document.export_to_markdown().strip()
    except ImportError:
        pass  # Docling absent : repli ci-dessous
    except Exception as exc:  # Docling lève ses propres erreurs selon le fichier
        raise SourceError("This PDF could not be read") from exc

    from pypdf import PdfReader

    try:
        reader = PdfReader(BytesIO(data))
        return "\n".join((page.extract_text() or "").strip() for page in reader.pages).strip()
    except Exception as exc:
        raise SourceError("This PDF could not be read") from exc


def _image_text(data: bytes) -> str:
    """Texte d'une image par PaddleOCR. Renvoie "" si PaddleOCR n'est pas installé."""
    try:
        import numpy as np
        from PIL import Image

        image = np.array(Image.open(BytesIO(data)).convert("RGB"))
        engine = _paddle()
    except ImportError:
        return ""
    except Exception as exc:
        raise SourceError("This image could not be read") from exc

    lines: list[str] = []
    for page in engine.predict(image):
        texts = page.get("rec_texts") if isinstance(page, dict) else getattr(page, "rec_texts", None)
        lines.extend(t for t in (texts or []) if t and t.strip())
    return "\n".join(lines).strip()


def extract_text(name: str, data: bytes) -> str:
    lower = name.lower()
    if lower.endswith(TEXT_EXTENSIONS):
        return data.decode("utf-8", errors="replace").strip()
    if lower.endswith(PDF_EXTENSION):
        return _pdf_text(name, data)
    if is_image(name):
        return _image_text(data)
    return ""
