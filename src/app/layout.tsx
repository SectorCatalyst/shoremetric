import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Space_Mono } from "next/font/google";
import "./globals.css";

const display = Barlow_Condensed({ variable: "--font-display", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const mono = Space_Mono({ variable: "--font-mono", subsets: ["latin"], weight: ["400", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://shoremetric.com"),
  title: "Shoremetric — Find the workable weather window",
  description: "Live coastal forecast analysis for surveys, drone capture and small-vessel lift planning.",
  openGraph: { title: "Shoremetric", description: "Live operating-window intelligence for work near the water.", url: "https://shoremetric.com", siteName: "Shoremetric", type: "website" },
};

export const viewport: Viewport = { themeColor: "#090d10", colorScheme: "dark" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en-CA" className={`${display.variable} ${mono.variable}`}><body>{children}</body></html>;
}
