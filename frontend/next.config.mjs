/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export: deploys to S3 + CloudFront. No server-side rendering.
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
