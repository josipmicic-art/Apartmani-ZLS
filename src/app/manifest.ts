import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Apartmani ZLS",
    short_name: "ZLS",
    description: "Dolasci, čišćenje i održavanje apartmana",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF9F6",
    theme_color: "#6B6450",
    lang: "hr",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
