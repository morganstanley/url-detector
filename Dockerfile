# Container image for the URL Detector GitHub Action.
#
# The image intentionally ships no source and runs no build: at runtime the
# entrypoint installs the published @morgan-stanley/url-detector package from
# the npm registry using the required `version` action input, then runs its CLI.
# The Tree-sitter Linux prebuilds need the newer libstdc++ shipped by Trixie.
FROM node:22-trixie-slim

# Dedicated non-root user plus the directory the package is installed into.
RUN useradd --create-home --shell /bin/bash url-detector \
    && mkdir -p /action \
    && chown url-detector /action

COPY action-entrypoint.sh /usr/local/bin/action-entrypoint.sh
RUN chmod 755 /usr/local/bin/action-entrypoint.sh

USER url-detector

ENTRYPOINT ["/usr/local/bin/action-entrypoint.sh"]
