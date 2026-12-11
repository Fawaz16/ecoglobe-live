import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter, JetBrains_Mono } from "next/font/google";

import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

/** Editorial display face, used for headlines only. */
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "EcoGlobe Live — Real-Time Water Depletion & Air Pollution Lab",
  description:
    "Watch global freshwater depletion and airborne pollution accumulate per second, inspect why it happens, and simulate clean-tech interventions. Free and open source, by OpenGuard AI.",
  applicationName: "EcoGlobe Live",
  authors: [{ name: "OpenGuard AI" }],
  keywords: [
    "water depletion",
    "air quality",
    "PM2.5",
    "environmental telemetry",
    "open data",
    "OpenGuard AI",
  ],
  openGraph: {
    title: "EcoGlobe Live — Real-Time Water & Air Telemetry",
    description:
      "A 60fps visual simulation of freshwater depletion and air pollution, built on free public environmental data.",
    siteName: "EcoGlobe Live",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#F7EFE5",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} ${instrumentSerif.variable}`}
    >
      <body className="paper min-h-screen font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
