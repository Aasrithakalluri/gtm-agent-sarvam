import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Anek_Telugu, Hind_Guntur, Mukta } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const display = Anek_Devanagari({ subsets: ["latin", "devanagari"], variable: "--display" });
const body = Mukta({ subsets: ["latin", "devanagari"], weight: ["400", "500", "600"], variable: "--body" });
// Telugu letters come from these. They download only when a page shows some.
const displayTe = Anek_Telugu({ subsets: ["telugu"], variable: "--display-te", preload: false });
const bodyTe = Hind_Guntur({ subsets: ["telugu"], weight: ["400", "500", "600"], variable: "--body-te", preload: false });

export const metadata: Metadata = {
  title: "Cowork outreach agent (demo)",
  description: "An AI agent that runs outreach conversations with simulated people. Built for a hiring assignment.",
  robots: { index: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#12343b" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${displayTe.variable} ${bodyTe.variable}`}>
      <body>
        <p className="banner">Demo built for a hiring assignment. Not an official Sarvam product. All people are simulated.</p>
        <header className="top">
          <nav aria-label="Pages">
            <Link href="/">Play the prospect</Link>
            <Link href="/leads">Leads</Link>
            <Link href="/autopilot">Autopilot</Link>
            <Link href="/how-it-works">How it works</Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
