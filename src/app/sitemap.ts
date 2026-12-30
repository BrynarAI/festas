import type { MetadataRoute } from "next";

const site = process.env.AUTH_URL ?? "https://festanaagenda.jezreel.dev";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${site}/` }, { url: `${site}/loja` }];
}
