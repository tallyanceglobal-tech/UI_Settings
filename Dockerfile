# Stage 1: build the React app
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Build-time values. The browser calls the backend directly on api.tallyanceglobal.com.
# vite.config.js also requires the dev-server values, so they are set here too.
ENV VITE_API_BASE=https://api.tallyanceglobal.com/api/external/v1/ui-config \
    VITE_API_PROXY_PATH=/api \
    VITE_API_PROXY_TARGET=http://ms-settings:7070 \
    VITE_DEV_SERVER_PORT=5173 \
    VITE_LOGIN_ENTITY_NAME=USER_LOGIN \
    VITE_LOGIN_API=https://api.tallyanceglobal.com/api/external/v1/auth/login

# The app is served at https://tallyanceglobal.com/loginpage/
RUN npm run build -- --base=/loginpage/

# Stage 2: serve the built files with nginx
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
