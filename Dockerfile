# syntax=docker/dockerfile:1
# データを作る道具をまとめたイメージ。make build はこの中で動く

FROM ghcr.io/astral-sh/uv:0.13.12@sha256:9a080616fc96583cc7014041433121eec66b0e00d255a25b4d9ba81397716fbb AS uv

# tippecanoe は配布用のバイナリが無いので、実行するイメージと同じ OS でビルドする
FROM ghcr.io/osgeo/gdal:ubuntu-full-3.13.3@sha256:2dd0f81ef927ff4c3d4dbe4f73c029dc86d4073974c0564f8e196f6e1412e2e0 AS tippecanoe
ARG TIPPECANOE_VERSION=2.79.0
RUN apt-get update \
  && apt-get install -y --no-install-recommends build-essential ca-certificates curl libsqlite3-dev zlib1g-dev \
  && rm -rf /var/lib/apt/lists/*
# Apple シリコンの Mac で amd64 をエミュレーションすると、この OS の tar はファイルを開けない。展開は Python で行う
RUN curl -fsSL -o /tmp/tippecanoe.tar.gz "https://github.com/felt/tippecanoe/archive/refs/tags/${TIPPECANOE_VERSION}.tar.gz" \
  && python3 -c "import tarfile; tarfile.open('/tmp/tippecanoe.tar.gz').extractall('/tmp', filter='data')" \
  && make -C "/tmp/tippecanoe-${TIPPECANOE_VERSION}" -j"$(nproc)" \
  && make -C "/tmp/tippecanoe-${TIPPECANOE_VERSION}" install PREFIX=/opt/tippecanoe

FROM ghcr.io/osgeo/gdal:ubuntu-full-3.13.3@sha256:2dd0f81ef927ff4c3d4dbe4f73c029dc86d4073974c0564f8e196f6e1412e2e0
ARG NODE_VERSION=24.22.2
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl git make xz-utils \
  && rm -rf /var/lib/apt/lists/*
RUN arch="$(dpkg --print-architecture)" \
  && case "$arch" in amd64) node_arch=x64 ;; arm64) node_arch=arm64 ;; *) exit 1 ;; esac \
  && curl -fsSL -o /tmp/node.tar.xz "https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-${node_arch}.tar.xz" \
  && python3 -c "import tarfile, shutil; tarfile.open('/tmp/node.tar.xz').extractall('/tmp/node', filter='tar')" \
  && cp -a /tmp/node/node-v${NODE_VERSION}-linux-${node_arch}/. /usr/local/ \
  && rm -rf /tmp/node /tmp/node.tar.xz
COPY --from=tippecanoe /opt/tippecanoe /usr/local
COPY --from=uv /uv /uvx /usr/local/bin/

WORKDIR /opt/geojson
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY pyproject.toml uv.lock .python-version ./
ENV UV_PROJECT_ENVIRONMENT=/opt/geojson/.venv \
    UV_PYTHON_DOWNLOADS=never \
    UV_PYTHON=/usr/bin/python3 \
    UV_LINK_MODE=copy
RUN uv sync --frozen --no-install-project
ENV PATH=/opt/geojson/.venv/bin:/opt/geojson/node_modules/.bin:$PATH \
    GEOJSON_IN_IMAGE=1

WORKDIR /work
