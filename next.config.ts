import type { NextConfig } from "next";

// Köhnə ünvanlar: /?cat=4, /?q=..., /?sets=1. Google və paylaşılmış linklər itməsin.
const old = ["cat", "q", "sale", "max", "store", "size", "sort", "page"];
const nextConfig: NextConfig = {
  redirects: async () => [
    { source: "/", has: [{ type: "query", key: "sets" }], destination: "/destler", permanent: true },
    ...old.map((key) => ({ source: "/", has: [{ type: "query" as const, key }], destination: "/axtar", permanent: true })),
  ],
};

export default nextConfig;
