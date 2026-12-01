FROM node:24-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS builder
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
ARG NEXT_PUBLIC_MPI_ADMISSION_MODE=off
ARG NEXT_PUBLIC_MPI_ADMISSION_BASE=/openmrs/mpi-admission-gateway
ARG NEXT_PUBLIC_AUTH_MODE=openmrs
ARG NEXT_PUBLIC_RECETA_ENABLED=false
ARG RECETA_PACKAGE_SHA256
ENV NEXT_PUBLIC_MPI_ADMISSION_MODE=$NEXT_PUBLIC_MPI_ADMISSION_MODE \
    NEXT_PUBLIC_MPI_ADMISSION_BASE=$NEXT_PUBLIC_MPI_ADMISSION_BASE \
    NEXT_PUBLIC_AUTH_MODE=$NEXT_PUBLIC_AUTH_MODE \
    NEXT_PUBLIC_RECETA_ENABLED=$NEXT_PUBLIC_RECETA_ENABLED
ENV NEXT_TELEMETRY_DISABLED=1
RUN --mount=type=secret,id=receta_package,required=false \
    if [ "$NEXT_PUBLIC_RECETA_ENABLED" = "true" ]; then \
      printf '%s  %s\n' "$RECETA_PACKAGE_SHA256" /run/secrets/receta_package | sha256sum -c - && \
      mkdir -p node_modules/@lopior2/snre-receta && \
      tar -xzf /run/secrets/receta_package -C node_modules/@lopior2/snre-receta --strip-components=1 && \
      node scripts/prepare-receta-tfc.mjs; \
    fi
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ARG NEXT_PUBLIC_AUTH_MODE=openmrs
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
ENV NEXT_PUBLIC_AUTH_MODE=$NEXT_PUBLIC_AUTH_MODE
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /opt/yarn-v* \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
      /usr/local/bin/yarn /usr/local/bin/yarnpkg
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:3000/bahmni/api/health || exit 1
CMD ["node", "server.js"]
