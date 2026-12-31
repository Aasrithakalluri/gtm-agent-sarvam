import type { NextConfig } from "next";
const config: NextConfig = {
  outputFileTracingRoot: import.meta.dirname,
  async headers() {
    return [{ source: "/(.*)", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" }, { key: "X-Robots-Tag", value: "noindex" },
    ] }];
  },
};
export default config;
