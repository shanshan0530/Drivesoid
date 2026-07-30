# SPDX-License-Identifier: CC-BY-NC-SA-4.0
# Copyright (c) 2026 A1batr055 - https://github.com/A1batr055/Drivesoid
FROM node:20-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .

ENV NODE_ENV=production
CMD ["npm", "start"]
