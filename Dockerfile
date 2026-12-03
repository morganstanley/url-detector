# syntax=docker/dockerfile:1

# The Tree-sitter Linux prebuilds need the newer libstdc++ shipped by Trixie.
FROM node:22-trixie-slim
ARG TARGETARCH
RUN test "$TARGETARCH" = amd64 || { echo "The Action image supports Linux x64 (amd64)." >&2; exit 1; }

# The non-root user needs a writable directory for explicit npm overrides.
RUN useradd --create-home --shell /bin/bash url-detector \
    && mkdir -p /action \
    && chown url-detector /action

COPY --chmod=0755 .action-binary/url-detector-linux /usr/local/bin/url-detector
COPY .action-binary/url-detector-linux.sbom.cdx.json /usr/share/doc/url-detector/sbom.cdx.json
COPY --chmod=0755 action-entrypoint.sh /usr/local/bin/action-entrypoint.sh

USER url-detector

ENTRYPOINT ["/usr/local/bin/action-entrypoint.sh"]
