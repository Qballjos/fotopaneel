FROM node:22-trixie-slim@sha256:45721e27b64d8e502e2f73c1662ecc4ec1e21da6c750402cbff7b508b4e42298
LABEL org.opencontainers.image.source=https://github.com/Qballjos/homeyview org.opencontainers.image.licenses=MIT
# De twee stuurprogramma's zijn voor VIDEO_HARDWARE=vaapi (Intel en AMD); dat van Intel bestaat niet voor arm64 (Raspberry Pi). tini ruimt gestopte omzettingen op.
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg mesa-va-drivers tini $([ "$(dpkg --print-architecture)" = amd64 ] && echo intel-media-va-driver) && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY parseuri ./parseuri
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY . .
ENV NODE_ENV=production GEGEVENS=/gegevens
# 99:100 is op Unraid nobody:users, de eigenaar van appdata.
RUN install -d -o 99 -g 100 /gegevens
USER 99:100
VOLUME /gegevens
EXPOSE 8090
# Elk antwoord telt, ook 403: de container zelf staat niet op de IP-lijst.
HEALTHCHECK --interval=1m --timeout=5s --start-period=20s CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.POORT || 8090)).catch(() => process.exit(1))"]
ENTRYPOINT ["tini", "--"]
CMD ["node", "server.js"]
