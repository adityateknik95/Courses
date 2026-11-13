import path from 'path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Monorepo root, so Next doesn't guess from stray lockfiles higher up.
  outputFileTracingRoot: path.join(__dirname, '../..'),
};

export default nextConfig;
