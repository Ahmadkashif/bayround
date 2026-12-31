import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { product } from "@config";
import { env } from "@/server/env";
import "./globals.css";

export const generateMetadata = (): Metadata => ({
  metadataBase: new URL(env.appUrl),
  title: { default: `${product.name}: sticky card counts and trends for greenhouses`, template: `%s | ${product.name}` },
  description: "Photograph your yellow sticky cards. See which greenhouse bay has whitefly rising this week, and what your own plan says to do.",
  openGraph: { siteName: product.name, type: "website", images: ["/share.png"] }, twitter: { card: "summary_large_image" },
});
export const viewport: Viewport = { themeColor: "#132b1e", viewportFit: "cover" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
