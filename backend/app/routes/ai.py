"""Modèle local : état d'Ollama et extraction des documents sources."""
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from .. import config, llm, sources
from ..deps import current_user

router = APIRouter(prefix="/ai", tags=["ai"])
MAX_SOURCE_TEXT = 20000  # même limite que le champ « text » de la génération


@router.get("/status")
def ai_status(user=Depends(current_user)):
    return llm.status()


@router.post("/extract")
async def extract(files: list[UploadFile] = File(...), user=Depends(current_user)):
    """Renvoie le texte de chaque document. Le front le réenvoie à la génération."""
    if len(files) > 10:
        raise HTTPException(422, "Up to 10 files at a time")
    results, parts, total = [], [], 0
    for upload in files:
        name = (upload.filename or "document").strip()[:120]
        if not sources.supported(name):
            results.append({"name": name, "chars": 0, "error": "Unsupported file type"})
            continue
        data = await upload.read(config.MAX_UPLOAD_BYTES + 1)
        if len(data) > config.MAX_UPLOAD_BYTES:
            results.append({"name": name, "chars": 0, "error": "File is larger than 5 MB"})
            continue
        try:
            text = sources.extract_text(name, data)
        except sources.SourceError as exc:
            results.append({"name": name, "chars": 0, "error": str(exc)})
            continue
        if sources.is_image(name):
            # Qwen3-VL décrit le visuel (graphique, schéma) ; le texte de l'image vient de PaddleOCR.
            try:
                description = llm.describe_image(data)
            except llm.LLMError:
                description = ""
            if description:
                text = "\n".join(part for part in (text, f"Visual description: {description}") if part)
        if text:
            room = MAX_SOURCE_TEXT - total
            clipped = text[:room]
            total += len(clipped)
            parts.append(f"# {name}\n{clipped}")
        if text:
            result_error = None
        elif sources.is_image(name):
            ai_status = llm.status()
            if not ai_status["reachable"]:
                result_error = "Image analysis unavailable: Ollama is not running"
            elif not ai_status["vision_installed"]:
                result_error = f"Image analysis unavailable: Ollama vision model {config.OLLAMA_VISION_MODEL} is not installed"
            else:
                result_error = "No text or visual content could be read from the image"
        else:
            result_error = "No text or visual content found"
        results.append({"name": name, "chars": len(text), "error": result_error})
    return {"files": results, "text": "\n\n".join(parts)[:MAX_SOURCE_TEXT]}
