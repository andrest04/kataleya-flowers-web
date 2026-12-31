import { withBotId } from "botid/next/config";
import type { NextConfig } from "next";

import { IMAGE_DEVICE_SIZES, IMAGE_SIZES } from "./src/lib/imageStorage/r2Url";
import {
  buildSecurityHeaders,
  SAME_ORIGIN_RESOURCE_HEADER,
  SAME_ORIGIN_RESOURCE_SOURCE,
} from "./src/lib/securityHeaders";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  logging: { serverFunctions: false },
  experimental: {
    turbopackFileSystemCacheForDev: true,
  },
  images: {
    deviceSizes: IMAGE_DEVICE_SIZES,
    imageSizes: IMAGE_SIZES,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: buildSecurityHeaders(process.env.R2_PUBLIC_URL),
      },
      {
        source: SAME_ORIGIN_RESOURCE_SOURCE,
        headers: [SAME_ORIGIN_RESOURCE_HEADER],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/admin/dashboard",
        destination: "/admin",
        permanent: true,
      },
    ];
  },
};

export default withBotId(nextConfig);
