FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Apply database migrations, then start the dev server.
CMD ["sh", "-c", "node scripts/migrate.mjs && npm run dev"]
