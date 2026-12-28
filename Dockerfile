FROM python:3.12-slim AS builder
WORKDIR /build
COPY pyproject.toml README.md ./
COPY src/ src/
RUN python -m pip wheel --no-cache-dir --wheel-dir /wheels .

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN --mount=type=bind,from=builder,source=/wheels,target=/wheels \
    python -m pip install --no-cache-dir --no-index --find-links=/wheels tradecraft-graph \
    && useradd --create-home --uid 10001 masque
USER masque
WORKDIR /home/masque
EXPOSE 8005
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 CMD ["python","-c","from urllib.request import urlopen; urlopen('http://127.0.0.1:8005/healthz',timeout=2).read()"]
CMD ["python","-m","uvicorn","tradecraft_graph.api:create_app","--factory","--host","0.0.0.0","--port","8005"]
