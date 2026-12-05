import type { Metadata } from "next";
import {
  Syne,
  Instrument_Serif,
  Space_Grotesk,
  Space_Mono,
  Bodoni_Moda,
} from "next/font/google";
import "./globals.css";

const syne = Syne({
  weight: ["600", "700", "800"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-syne",
});

const instrumentSerif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-instrument-serif",
});

const spaceGrotesk = Space_Grotesk({
  weight: ["300", "400", "500", "600"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-space-grotesk",
});

const spaceMono = Space_Mono({
  weight: ["400", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-space-mono",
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
      className={`${syne.variable} ${instrumentSerif.variable} ${spaceGrotesk.variable} ${spaceMono.variable} ${bodoniModa.variable}`}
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
