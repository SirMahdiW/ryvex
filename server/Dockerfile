FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY index.js ./
ENV PORT=8787
ENV CORS_ORIGIN=*
EXPOSE 8787
CMD ["node", "index.js"]
