import type { MetadataRoute } from "next";

/** Ana ekrana əlavə edəndə: ad, loqo və rənglər (Android, Windows, Mac, iOS). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "Sedmark", short_name: "Sedmark", description: "Sədərək qiyməti, qapında", lang: "az",
    start_url: "/", scope: "/", display: "standalone", background_color: "#faf9f5", theme_color: "#ffffff",
    icons: ([["any", "icon"], ["maskable", "maskable"]] as const).flatMap(([purpose, file]) =>
      ["192", "512"].map((n) => ({ src: `/icons/${file}-${n}.png`, sizes: `${n}x${n}`, type: "image/png", purpose }))),
  };
}
