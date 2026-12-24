import type { Metadata } from "next";
import "./globals.css";
import { Inter } from "next/font/google";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Dreh am Rad",
  description: "Crazy Christmas Wheel",
  // app/favicon.ico is linked by Next itself. These live in /img because
  // proxy.ts only serves that folder without a login.
  icons: {
    icon: { url: "/img/icon-192.png", sizes: "192x192", type: "image/png" },
    apple: { url: "/img/apple-touch-icon.png", sizes: "180x180" },
  },
};

const inter = Inter({ subsets: ["latin"] });

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de">
      <body className={inter.className}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
