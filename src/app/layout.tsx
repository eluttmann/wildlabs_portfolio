import type { Metadata, Viewport } from "next";
import { BIO_LINES } from "@/content/site";
import "./globals.css";

export const metadata: Metadata = {
  title: "Wild Labs",
  description: BIO_LINES.join(" "),
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#F3F3F1",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="h-full">{children}</body>
    </html>
  );
}
