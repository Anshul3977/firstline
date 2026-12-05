import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Firstline — Startup outreach",
  description: "Find founders at Indian startups and write a grounded first email.",
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
