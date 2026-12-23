FROM node:24-bookworm-slim AS frontend
WORKDIR /build
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json index.html vite.config.ts ./
COPY src/ ./src/
RUN npm run build

FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv/expim
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py ledger.py schema.py report.sql test_api.py ./
COPY --from=frontend /build/dist ./dist
USER 10001:10001
EXPOSE 8000
CMD ["python", "-m", "uvicorn", "app:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000"]
