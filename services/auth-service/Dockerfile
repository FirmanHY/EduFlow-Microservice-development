FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN apk add --no-cache python3 make g++ \
    && npm install --production

COPY src ./src

EXPOSE 3000

CMD ["node", "src/index.js"]
