ARG REGISTRY_PROXY_DOCKER=docker.io
ARG NODE_VERSION=24.23
ARG NPM_REGISTRY=https://registry.npmjs.org/
ARG PNPM_VERSION=11.29
ARG BUN_VERSION=1.4
ARG BACKLOG_MD_VERSION=1.57
ARG CLAUDE_CODE_VERSION=2.1
ARG CLAUDE_AGENT_ACP_VERSION=0.115
ARG OPENCODE_VERSION=2.4

# --------------------------------------------------------------------------------------- BASE -----
FROM ${REGISTRY_PROXY_DOCKER}/library/node:${NODE_VERSION}-trixie-slim AS base
ARG NPM_REGISTRY
ARG PNPM_VERSION
ENV NPM_CONFIG_REGISTRY=${NPM_REGISTRY} \
    PNPM_CONFIG_REGISTRY=${NPM_REGISTRY} \
    PNPM_HOME=/usr/local/share/pnpm
ENV PATH=${PNPM_HOME}/bin:${PATH}

RUN groupadd --gid 10001 kannwas \
    && useradd \
      --create-home \
      --gid kannwas \
      --home-dir /home/kannwas \
      --shell /usr/sbin/nologin \
      --uid 10001 \
      kannwas

RUN npm install --global "pnpm@${PNPM_VERSION}"

# ------------------------------------------------------------------------------------ BUILDER -----
FROM base AS builder
ARG BUN_VERSION

RUN pnpm add --global --allow-build=bun "bun@${BUN_VERSION}"

WORKDIR /src
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY build.ts bunfig.toml tsconfig.json ./
COPY src ./src
RUN bun run build:local

# ------------------------------------------------------------------------------------- RUNNER -----
FROM base AS runner
ARG BACKLOG_MD_VERSION
ARG CLAUDE_AGENT_ACP_VERSION
ARG CLAUDE_CODE_VERSION
ARG OPENCODE_VERSION

# The two postinstalls link the platform binary from an optional dependency, they download nothing
RUN pnpm add --global \
      --allow-build=@anthropic-ai/claude-code \
      --allow-build=@opencode/cli \
      "@agentclientprotocol/claude-agent-acp@${CLAUDE_AGENT_ACP_VERSION}" \
      "@anthropic-ai/claude-code@${CLAUDE_CODE_VERSION}" \
      "@opencode/cli@${OPENCODE_VERSION}" \
      "backlog.md@${BACKLOG_MD_VERSION}"

COPY --from=builder /src/dist/kannwas /usr/local/bin/kannwas
RUN install --directory --group=kannwas --owner=kannwas /workspace

USER kannwas:kannwas
WORKDIR /workspace
CMD ["kannwas", "up"]
