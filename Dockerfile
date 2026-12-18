# Stage 1: Build the Next.js app
FROM ubuntu:24.04 AS builder

# Install Node.js (20.x) and sendmail
RUN apt-get update \
    && apt-get install -y --fix-missing curl ca-certificates sendmail \
    && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && rm -rf /var/lib/apt/lists/*

ARG HTTP_PROXY
ARG HTTPS_PROXY
ARG NO_PROXY
ENV http_proxy=$HTTP_PROXY \
    https_proxy=$HTTPS_PROXY \
    no_proxy=$NO_PROXY \
    HTTP_PROXY=$HTTP_PROXY \
    HTTPS_PROXY=$HTTPS_PROXY \
    NO_PROXY=$NO_PROXY

WORKDIR /app
COPY package*.json ./
# Improve npm resilience and optionally honor proxies
# Both ONNX installer generations bundle the CPU runtime. Skip optional GPU downloads.
RUN npm config set registry https://registry.npmjs.org/ \
 && npm config set fetch-retries 5 \
 && npm config set fetch-retry-factor 2 \
 && npm config set fetch-retry-maxtimeout 120000 \
 && npm config set fetch-retry-mintimeout 20000 \
 && if [ -n "$HTTP_PROXY" ]; then npm config set proxy "$HTTP_PROXY"; fi \
 && if [ -n "$HTTPS_PROXY" ]; then npm config set https-proxy "$HTTPS_PROXY"; fi \
 && ONNXRUNTIME_NODE_INSTALL=skip npm_config_onnxruntime_node_install_cuda=skip npm ci --no-audit --no-fund

COPY . .
RUN npm run build && rm -rf -- /app/.next/cache && npm cache clean --force

# Stage 2: Production image with nginx and sendmail
FROM ubuntu:24.04

# Install Node.js (20.x), nginx, and sendmail
ARG HTTP_PROXY
ARG HTTPS_PROXY
ARG NO_PROXY
ENV http_proxy=$HTTP_PROXY \
    https_proxy=$HTTPS_PROXY \
    no_proxy=$NO_PROXY \
    HTTP_PROXY=$HTTP_PROXY \
    HTTPS_PROXY=$HTTPS_PROXY \
    NO_PROXY=$NO_PROXY

RUN apt-get update \
    && apt-get install -y --fix-missing curl ca-certificates sendmail \
    && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs nginx \
    && rm -rf /var/lib/apt/lists/*

# Set timezone to America/Toronto
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
    && apt-get install -y --fix-missing tzdata \
    && ln -snf /usr/share/zoneinfo/America/Toronto /etc/localtime \
    && echo "America/Toronto" > /etc/timezone \
    && dpkg-reconfigure -f noninteractive tzdata \
    && rm -rf /var/lib/apt/lists/* /tmp/* /var/tmp/*

# Copy the Next.js build from the builder stage
WORKDIR /app

# Copy package files first
COPY --from=builder /app/package*.json ./

# Install ONLY production dependencies in the final image
# The Ubuntu amd64 image uses glibc. Keep the CPU runtimes for both
# inference packages. Drop foreign binaries before committing this layer.
RUN npm config set registry https://registry.npmjs.org/ \
    && npm config set fetch-retries 5 \
    && npm config set fetch-retry-factor 2 \
    && npm config set fetch-retry-maxtimeout 120000 \
    && npm config set fetch-retry-mintimeout 20000 \
    && ONNXRUNTIME_NODE_INSTALL=skip npm_config_onnxruntime_node_install_cuda=skip npm ci --omit=dev --no-audit --no-fund \
    && if [ "$(dpkg --print-architecture)" = amd64 ]; then \
         for ort in node_modules/onnxruntime-node/bin/napi-v6 \
                    node_modules/@imgly/background-removal-node/node_modules/onnxruntime-node/bin/napi-v3; do \
           test -d "$ort/linux/x64" || exit 1; \
           rm -rf -- "$ort/win32" "$ort/darwin" "$ort/linux/arm64" || exit 1; \
         done; \
         rm -rf -- node_modules/@next/swc-linux-x64-musl \
           node_modules/@img/sharp-linuxmusl-x64 node_modules/@img/sharp-libvips-linuxmusl-x64 \
           node_modules/lightningcss-linux-x64-musl node_modules/@tailwindcss/oxide-linux-x64-musl; \
       fi \
    && node -e 'const a = require("onnxruntime-node"); const b = require("./node_modules/@imgly/background-removal-node/node_modules/onnxruntime-node"); if (!a.InferenceSession || !b.InferenceSession) process.exit(1)' \
    && node -e 'require("sharp")({ create: { width: 2, height: 2, channels: 3, background: "#3399ff" } }).png().toBuffer().then(b => { if (b[0] !== 137) process.exit(1) })' \
    && npm cache clean --force

# Copy build artifacts and necessary files
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/next.config.mjs ./
COPY --from=builder /app/proxy.js ./

# Remove the default Nginx configuration
RUN rm /etc/nginx/sites-available/default \
    && rm /etc/nginx/sites-enabled/default

# Copy the custom Nginx configuration
COPY ./default.conf /etc/nginx/sites-available/default
RUN ln -s /etc/nginx/sites-available/default /etc/nginx/sites-enabled/default

# Expose the application port
EXPOSE 3000

# Create a startup script
RUN echo '#!/bin/bash\n\
set -e\n\
\n\
# Start nginx in the background\n\
nginx\n\
\n\
# Start Next.js on port 3001 in the foreground\n\
exec npm run start -- -p 3001\n\
' > /start.sh && chmod +x /start.sh

# Start services
CMD ["/start.sh"]
