FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ENV NEXT_PUBLIC_API_BASE_URL=http://api:8000
ARG NEXT_PUBLIC_WINDY_API_KEY
RUN npm run build
CMD ["npm","start"]
