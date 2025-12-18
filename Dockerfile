FROM node:18-alpine

# Install build dependencies for node-pty
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    bash \
    curl \
    wget \
    nmap \
    nmap-scripts \
    git \
    netcat-openbsd \
    bind-tools

# Create app directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install --production

# Copy application files
COPY . .

# Create necessary directories
RUN mkdir -p uploads files flags logs

# Expose ports
EXPOSE 3000

# Run as non-root user (but still vulnerable for educational purposes)
RUN addgroup -g 1001 -S appuser && \
    adduser -S appuser -u 1001 && \
    chown -R appuser:appuser /app

USER appuser

# Start the application
CMD ["node", "app-enhanced.js"]
