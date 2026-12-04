# Builds the static site, then serves it with nginx.
#   docker build -t tessellate-website .
#   docker run --rm -p 8080:80 tessellate-website
# Pass --build-arg BASE_PATH=/some-path to serve the site under a sub-path.

# Node 22, as in CI. Pinned to a major: corepack (used for pnpm) is no longer
# bundled with Node from 25 on, so node:latest breaks the build.
FROM node:22-slim AS build

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

WORKDIR /app

# All of the site's packages are devDependencies (they are only needed to
# build it), so install everything: --prod would install nothing.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

COPY . .
ARG BASE_PATH=""
ENV BASE_PATH=$BASE_PATH
RUN pnpm build

FROM nginx:stable-alpine

COPY --from=build /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
