import type { Metadata } from "next";
import {
  Instrument_Serif,
  Manrope,
  IBM_Plex_Mono,
  Bodoni_Moda,
} from "next/font/google";
import "./globals.css";

const instrumentSerif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-instrument-serif",
});

const manrope = Manrope({
  weight: ["300", "400", "500"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-manrope",
});

const ibmPlexMono = IBM_Plex_Mono({
  weight: ["400", "500"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-ibm-plex-mono",
});

const bodoniModa = Bodoni_Moda({
  weight: ["500"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-bodoni-moda",
});

export const metadata: Metadata = {
  title: "The 25th Hour — one more hour, every day",
  description:
    "A black hole swallows the day, and gives one hour back. Imagine what you could do with one extra hour every day.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${instrumentSerif.variable} ${manrope.variable} ${ibmPlexMono.variable} ${bodoniModa.variable}`}
    >
      <body>
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
