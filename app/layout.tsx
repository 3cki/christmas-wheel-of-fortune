import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Grandstander } from "next/font/google";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Dreh am Rad",
  description: "Weihnachtliches Partyspiel mit Rentierrennen",
  // app/favicon.ico is linked by Next itself. These live in /img because
  // proxy.ts only serves that folder without a login.
  icons: {
    icon: { url: "/img/icon-192.png", sizes: "192x192", type: "image/png" },
    apple: { url: "/img/apple-touch-icon.png", sizes: "180x180" },
  },
};

export const viewport: Viewport = { themeColor: "#3b2a63" };

const grandstander = Grandstander({ subsets: ["latin"], variable: "--font-grandstander" });

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de" className={grandstander.variable}>
      <body className="font-sans text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
