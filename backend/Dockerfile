# Backend SmartDeck pour Render (Docker) : FastAPI + LibreOffice pour l'export PDF.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOME=/tmp \
    SOFFICE_BIN=soffice

# LibreOffice Impress (conversion PPTX -> PDF) et polices latines + arabes.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libreoffice-impress fonts-dejavu-core fonts-liberation fonts-noto-core \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements-prod.txt .
RUN pip install --no-cache-dir -r requirements-prod.txt
COPY app ./app
COPY scripts ./scripts

RUN useradd --create-home smartdeck && chown -R smartdeck /app
USER smartdeck

# Render fournit le port dans $PORT (10000 par défaut).
EXPOSE 10000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-10000} --proxy-headers --forwarded-allow-ips='*'"]
