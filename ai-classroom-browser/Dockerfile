FROM mcr.microsoft.com/playwright:v1.66.0-noble
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY server.js ./
USER pwuser
ENV PORT=8080
CMD ["node", "server.js"]
