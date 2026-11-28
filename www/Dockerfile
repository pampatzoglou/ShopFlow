# syntax=docker/dockerfile:1
# ── base ──────────────────────────────────────────────────────────────────────
# nginx stable, unprivileged variant: runs as UID 101 (mirrored by the chart's runAsUser) and
# listens on 8080. Slim: core HTTP modules only, which is all a static site needs.
# Local only (never published or deployed by ArgoCD), so tag-pinned rather than digest-pinned.
FROM nginxinc/nginx-unprivileged:1.28-alpine-slim AS base

COPY --chown=101:101 nginx.conf /etc/nginx/nginx.conf
# Our config replaces the image's; its entrypoint scripts (which rewrite conf.d) aren't needed.
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
EXPOSE 8080

# ── build ─────────────────────────────────────────────────────────────────────
# No bundling yet: stage the site and fail the build on an invalid nginx config.
FROM base AS build
COPY --chown=101:101 index.html shell.js styles.css /usr/share/nginx/html/
COPY --chown=101:101 ui/ /usr/share/nginx/html/ui/
RUN nginx -t -c /etc/nginx/nginx.conf

# ── develop ───────────────────────────────────────────────────────────────────
# Used by skaffold. Files are owned by the nginx user, so skaffold file sync can overwrite
# them in place and nginx serves the change on the next request.
FROM build AS develop

# ── production ────────────────────────────────────────────────────────────────
# Site files read-only to the server user; nginx writes only to /tmp (emptyDir in the chart).
FROM base AS production
LABEL org.opencontainers.image.title="www"
COPY --from=build --chown=root:root --chmod=a=rX /usr/share/nginx/html /usr/share/nginx/html
VOLUME ["/tmp"]
USER 101:101
