import type { MetadataRoute } from "next";

/**
 * For the phone's home screen. Without a scope, iOS may treat a page in
 * another folder than the one that was added as a foreign site and show
 * Safari's bar. There is no start_url on purpose: the icon then opens the
 * page it was made from, so the TV and the remote can each have one.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dreh am Rad",
    short_name: "Dreh am Rad",
    lang: "de",
    scope: "/",
    display: "standalone",
    background_color: "#3b2a63",
    theme_color: "#3b2a63",
    icons: [{ src: "/img/icon-192.png", sizes: "192x192", type: "image/png" }],
  };
}
