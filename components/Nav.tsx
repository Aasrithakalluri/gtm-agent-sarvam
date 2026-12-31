"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [["/", "Outreach"], ["/play", "Play the prospect"], ["/leads", "Leads"], ["/autopilot", "Autopilot"], ["/how-it-works", "How it works"]];

/** The page links, with the open page marked. */
export function Nav() {
  const path = usePathname();
  return <nav aria-label="Pages">{PAGES.map(([href, label]) => <Link key={href} href={href} aria-current={path === href || (href === "/" && path.startsWith("/inbox/")) ? "page" : undefined}>{label}</Link>)}</nav>;
}
