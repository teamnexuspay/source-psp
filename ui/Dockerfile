# syntax=docker/dockerfile:1
# Container image for the React front end. Build from ui/:
#   docker build -t source-psp-ui ui                          (calls the service)
#   docker build --build-arg VITE_MOCK=1 -t source-psp-ui ui  (demo, sample data only)
# Serves the built app with nginx on port 8080 and forwards /api to the service at API_URL.

FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY . .
# VITE_MOCK=1 builds the demo: the screens answer from sample data in the browser (src/api/mock.ts)
# and never call /api. Leave it empty to call the real source-psp service.
ARG VITE_MOCK=
ENV VITE_MOCK=${VITE_MOCK}
RUN npm run build

FROM nginxinc/nginx-unprivileged:alpine
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
# Address of the source-psp service, e.g. http://source-psp-backend:8080 or https://source-psp.example.com
ENV API_URL=http://source-psp-backend:8080
EXPOSE 8080
