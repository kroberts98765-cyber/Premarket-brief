import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pre-Market Brief",
  description: "Personal top-down pre-market research dashboard",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Pre-Market Brief", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#020617",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className="dark">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
