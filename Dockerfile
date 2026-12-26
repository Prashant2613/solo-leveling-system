FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOST=0.0.0.0 \
    PORT=8765 \
    SOLO_CLOUD_MODE=1 \
    SOLO_DATA_DIR=/var/data

WORKDIR /app

COPY server.py ./
COPY web ./web

RUN mkdir -p /var/data

EXPOSE 8765

CMD ["python", "server.py", "--no-browser"]
