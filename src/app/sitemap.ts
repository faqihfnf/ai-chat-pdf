import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { TOOLS } from "@/lib/tools";

// Public pages only: chats need an account and sign-in has nothing to index. No lastModified,
// because the pages have no real edit dates to report.
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["/", "/tools", ...TOOLS.map((tool) => `/tools/${tool.slug}`), "/privasi", "/ketentuan"];
  return paths.map((path) => ({ url: `${SITE_URL}${path === "/" ? "" : path}` }));
}
