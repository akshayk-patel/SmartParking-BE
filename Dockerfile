FROM node:20-alpine

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev

COPY . .
RUN chmod +x /app/docker-entrypoint.sh

EXPOSE 3000

CMD ["npm", "start"]
