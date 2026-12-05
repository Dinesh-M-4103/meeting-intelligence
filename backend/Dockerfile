FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/opt/huggingface

WORKDIR /app

# CPU-only torch first: the default wheel pulls in gigabytes of CUDA libraries we do not use.
RUN python -m pip install torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu

# Runtime dependencies only: pytest, ruff and httpx are in requirements-dev.txt.
COPY requirements.txt .
RUN python -m pip install -r requirements.txt

# The embedding model is downloaded now, at build time, so the container works offline
# and the first upload does not wait for a download. Keep EMBEDDING_MODEL in sync with .env.
ARG EMBEDDING_MODEL=all-MiniLM-L6-v2
RUN python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('${EMBEDDING_MODEL}', device='cpu')"

RUN useradd --create-home --uid 10001 app \
    && mkdir /data \
    && chown app:app /data \
    && chmod -R a+rX /opt/huggingface

COPY app ./app

USER app
ENV EMBEDDING_MODEL=${EMBEDDING_MODEL} \
    DATA_DIR=/data \
    HF_HUB_OFFLINE=1 \
    ANONYMIZED_TELEMETRY=False

EXPOSE 8000

# The model loads at start-up, so give the first check time.
HEALTHCHECK --interval=15s --timeout=5s --start-period=120s --retries=5 \
    CMD python -c "import sys, urllib.request; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=4).status == 200 else 1)"

CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
