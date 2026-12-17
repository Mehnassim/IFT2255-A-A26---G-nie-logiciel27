FROM node:22-alpine

WORKDIR /app

# L'application utilise uniquement les modules natifs de Node.js.
COPY --chown=node:node package.json ./
COPY --chown=node:node pageweb/ ./pageweb/
COPY --chown=node:node server/ ./server/
COPY --chown=node:node tests/ ./tests/

ENV HOST=0.0.0.0
ENV PORT=8000

USER node
EXPOSE 8000

CMD ["node", "server/index.cjs"]
