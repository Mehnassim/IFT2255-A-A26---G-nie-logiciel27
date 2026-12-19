FROM python:3.12-slim-bookworm

WORKDIR /app

# Node.js : tests JavaScript du frontend uniquement.
RUN apt-get update && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/*
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY pageweb/ ./pageweb/
COPY server/ ./server/
COPY tests/ ./tests/
RUN useradd --create-home app && mkdir -p /app/data && chown app:app /app/data

ENV HOST=0.0.0.0
ENV PORT=8000
ENV DATABASE_PATH=/app/data/mon-cheminement.sqlite3
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

USER app
EXPOSE 8000

CMD ["python", "-m", "server.main"]
