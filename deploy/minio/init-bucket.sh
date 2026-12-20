#!/usr/bin/env bash
set -euo pipefail

# Run from VPS after MinIO is up and Caddy is serving storage.nest-sc.com.
# Credentials come from minio.env (never commit them).
set -a; source "$(dirname "$0")/minio.env"; set +a
docker run --rm --network host minio/mc alias set local https://storage.nest-sc.com "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"
docker run --rm --network host minio/mc mb --ignore-existing local/nest-sc-media
docker run --rm --network host minio/mc anonymous set download local/nest-sc-media
echo "MinIO bucket is ready: nest-sc-media"

