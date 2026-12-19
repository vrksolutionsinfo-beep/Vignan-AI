const path = require("node:path");
const { loadEnvConfig } = require("@next/env");
loadEnvConfig(path.resolve(__dirname, "../.."));
module.exports = {
  poweredByHeader: false,
  devIndicators: false,
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination:
          (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000") +
          "/api/:path*",
      },
    ];
  },
};
