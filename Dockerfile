# LuckyMilitia full-stack server — game + API + WebSocket relay on one port.
# Works on Railway, Render, fly.io, or `docker run -p 8787:8787 .`
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
ENV PORT=8787
EXPOSE 8787
CMD ["node", "server/index.cjs"]
