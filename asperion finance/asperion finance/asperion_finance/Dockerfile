FROM python:3.12-slim
WORKDIR /app
COPY . .
# Local-only by design; use a tunnel or adapt binding behind an authenticated TLS proxy.
CMD ["python", "-m", "finance.server"]
