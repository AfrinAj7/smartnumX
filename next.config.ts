import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    serverExternalPackages: ["nodemailer"],
    experimental: {
        cpus: 1,
    },
    images: {
        remotePatterns: [
            {
                protocol: "https",
                hostname: "i.ytimg.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "img.youtube.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "encrypted-tbn0.gstatic.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "encrypted-tbn1.gstatic.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "raw.githubusercontent.com",
                pathname: "/**",
            },
        ],
    },
};

export default nextConfig;
