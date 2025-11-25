FROM nginx:alpine

# Serve from /usr/share/nginx/html
RUN rm -rf /usr/share/nginx/html/*
COPY web/ /usr/share/nginx/html/

# Simple healthcheck
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -q -O /dev/null http://localhost || exit 1
