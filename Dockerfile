FROM node:22-alpine

LABEL org.opencontainers.image.title="caibaoct-mcp" \
      org.opencontainers.image.description="财报CT (caibaoct.com) — Zero-auth China A-Share statutory financial report forensics & commodity spread radar MCP server" \
      org.opencontainers.image.url="https://caibaoct.com" \
      org.opencontainers.image.source="https://github.com/walkinginw/caibaoct" \
      org.opencontainers.image.licenses="MIT"

WORKDIR /app

COPY package.json ./
COPY bin ./bin

RUN chmod +x /app/bin/caibaoct-mcp.mjs && addgroup -S mcp && adduser -S mcp -G mcp
USER mcp

ENV CAIBAOCT_MCP_URL="https://caibaoct.com/mcp"

ENTRYPOINT ["node", "/app/bin/caibaoct-mcp.mjs"]
