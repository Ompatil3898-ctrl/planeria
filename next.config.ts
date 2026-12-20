import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  serverExternalPackages: ["pg", "nodemailer"],
  poweredByHeader: false,
};
export default nextConfig;
