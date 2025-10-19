import "./globals.css";
import Providers from "@/components/Providers";
import { Inter } from "next/font/google";
import Script from "next/script";

const inter = Inter({ subsets: ["latin"] });

export const metadata = {
  title: "BGRemover — Remove backgrounds from images instantly",
  description:
    "Upload any product or portrait photo and get a studio-ready transparent background in seconds with our AI-powered remover.",
  keywords: [
    "background removal",
    "image editing",
    "AI",
    "BGRemover",
    "transparent background",
  ],
  authors: [{ name: "BGRemover" }],
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    other: [
      {
        rel: "android-chrome-192x192",
        url: "/android-chrome-192x192.png",
      },
      {
        rel: "android-chrome-512x512",
        url: "/android-chrome-512x512.png",
      },
    ],
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <Script
          async
          defer
          src="https://your-umami-instance.com/script.js"
          data-website-id="4a24784c-8907-40a4-b65f-749f466a0584"
          strategy="afterInteractive"
        />
      </head>
      <body className={inter.className}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
