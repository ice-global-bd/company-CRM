import type { MetadataRoute } from "next";

/** Lets staff add the CRM to a home screen and open it without browser bars. */
export default function manifest(): MetadataRoute.Manifest {
  const icon = (name: string, size: number, purpose?: "maskable") => ({
    src: `/icons/${name}.png`,
    sizes: `${size}x${size}`,
    type: "image/png",
    ...(purpose ? { purpose } : {}),
  });
  return {
    name: "ICE Global CRM",
    short_name: "ICE CRM",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      icon("icon-192", 192),
      icon("icon-512", 512),
      icon("maskable-512", 512, "maskable"),
    ],
    shortcuts: [
      { name: "Leads", url: "/leads" },
      { name: "Inbox", url: "/inbox" },
      { name: "Follow-ups", url: "/tasks" },
    ],
  };
}
