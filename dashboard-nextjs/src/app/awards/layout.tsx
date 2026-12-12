import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "GameZone Awards 2026",
  description: "Oficjalne głosowanie GameZone Awards 2026.",
  openGraph: { title: "GameZone Awards 2026", images: [{ url: "/awards/banner.png" }] },
};

export default function AwardsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
