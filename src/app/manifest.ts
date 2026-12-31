import type { MetadataRoute } from "next";
import { SEO_DEFAULTS } from "@/lib/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Chankile Biriyani (ചങ്കിലെ ബിരിയാണി)",
    short_name: "Chankile Biriyani",
    description: SEO_DEFAULTS.description,
    start_url: "/",
    display: "standalone",
    background_color: "#fffaf3",
    theme_color: "#942821",
    icons: [
      {
        src: "/assets/images/logo.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
