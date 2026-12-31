import type { Metadata, Viewport } from "next";
import { DM_Mono, DM_Sans, Newsreader, Noto_Sans_Devanagari, Noto_Sans_Telugu } from "next/font/google";
import { Nav } from "@/components/Nav";
import "./sarvam-ui.css";
import "./globals.css";

const sans = DM_Sans({ subsets: ["latin"], axes: ["opsz"], variable: "--sans" });
const serif = Newsreader({ subsets: ["latin"], axes: ["opsz"], variable: "--serif" });
const mono = DM_Mono({ subsets: ["latin"], weight: "400", variable: "--mono", preload: false });
// Hindi, Marathi and Telugu letters come from these. They download only when a page shows some.
const deva = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--deva", preload: false });
const telu = Noto_Sans_Telugu({ subsets: ["telugu"], variable: "--telu", preload: false });

export const metadata: Metadata = {
  title: "Cowork outreach agent (demo)",
  description: "An AI agent that runs outreach conversations with simulated people. Built for a hiring assignment.",
  robots: { index: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#fcfcfc" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${mono.variable} ${deva.variable} ${telu.variable}`}>
      <body>
        <div className="sv">
          <p className="banner">Demo built for a hiring assignment. Not an official Sarvam product. All people are simulated.</p>
          <header className="top"><Nav /></header>
          <main>{children}</main>
        </div>
      </body>
    </html>
  );
}
