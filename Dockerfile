FROM node:24-bookworm-slim
WORKDIR /opt/windharbor
COPY package.json server.mjs index.html liveops.js game.js *.css ./
COPY server/ ./server/
COPY deploy/restore.mjs ./deploy/
COPY src/ ./src/
COPY assets/ ./assets/
RUN mkdir -p .local/backups && chown -R node:node .local
USER node
ENV HOST=0.0.0.0 PORT=4173 NODE_ENV=production
HEALTHCHECK --interval=15s --timeout=5s --start-period=5s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:4173/api/health').then(r=>r.json()).then(x=>process.exit(x.ok&&x.protocol===1?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.mjs"]
