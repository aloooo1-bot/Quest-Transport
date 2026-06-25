/** @type {import('next').NextConfig} */
const nextConfig = {
  // Local document uploads are served from /public/uploads in the MVP.
  // Swap to Vercel Blob / S3 later without touching the upload API contract.
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
