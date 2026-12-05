# Build context is the repository root, because the app imports the demo transcripts from ../samples:
#   docker build -f frontend/Dockerfile .
FROM node:22-alpine AS build

WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend ./
COPY samples /app/samples

# An empty API URL means "same origin": nginx forwards /api to the backend container.
ARG VITE_API_URL=
ARG VITE_USE_MOCK=false
ENV VITE_API_URL=${VITE_API_URL} \
    VITE_USE_MOCK=${VITE_USE_MOCK}
RUN npm run build

FROM nginx:1.29-alpine

COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
    CMD wget -q --spider http://127.0.0.1/ || exit 1
