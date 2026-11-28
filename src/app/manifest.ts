import type { MetadataRoute } from "next";

/** Lets farmers "Add to Home Screen" so the web app opens like a normal app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Spray Se Pehle · سپرے سے پہلے",
    short_name: "Spray Se Pehle",
    description: "Before you spray: send a cotton or wheat leaf photo and get independent advice in Urdu.",
    start_url: "/",
    display: "standalone",
    background_color: "#efeae2",
    theme_color: "#075e54",
    lang: "ur",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
