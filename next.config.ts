import type { NextConfig } from "next"
import path from "node:path"
import createNextIntlPlugin from "next-intl/plugin"

// @purama/retention est un package local (file:../packages/purama-retention), hors du
// dossier de l'app — Turbopack a besoin de ces réglages (piège SMARANA, PIEGES.md
// 2026-08-23) : transpilePackages + externalDir + outputFileTracingRoot + turbopack.root
// + resolveAlias, sinon `Module not found` malgré un tsc propre.
const nextConfig: NextConfig = {
  transpilePackages: ['@purama/smarana', '@purama/retention'],
  experimental: {
    externalDir: true,
  },
  outputFileTracingRoot: path.join(__dirname, '..'),
  turbopack: {
    root: path.join(__dirname, '..'),
    resolveAlias: {
      '@purama/retention': '../packages/purama-retention/src/index.ts',
    },
  },
}

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts")
export default withNextIntl(nextConfig)
