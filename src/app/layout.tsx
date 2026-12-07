import { APP, APP_FULL_NAME } from "@/config/app";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import ThemeProvider from "@/components/ThemeProvider";
import { themeBootScript } from "@/config/themes";

export const metadata: Metadata = {
  title: APP_FULL_NAME,
  description: APP.tagline,
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: APP_FULL_NAME, statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0c0d0f",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className="dark" suppressHydrationWarning>
      <head>
        {/* Applies your saved colour theme before the page paints (no flash of the default colour). */}
        <script dangerouslySetInnerHTML={{ __html: themeBootScript() }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Manrope:wght@400;500;600&display=swap"
        />
      </head>
      <body className="min-h-screen">
        <div className="app-glow" aria-hidden />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
