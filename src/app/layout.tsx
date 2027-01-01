import type { Metadata, Viewport } from "next";
import { clockAttribute } from "@/company/clock";
import "@/styles/base.css";
import "@/styles/shell.css";
import "@/styles/charts.css";
import "@/styles/tomorrow.css";
import "@/styles/seat-card.css";
import "@/styles/match.css";
import "@/styles/orders.css";
import "@/styles/workers.css";
import "@/styles/clients.css";
import "@/styles/margin.css";
import "@/styles/offer.css";
import "@/styles/client-site.css";

export const metadata: Metadata = {
  title: "Corbel Staffing",
  description: "Fills tomorrow's shifts with people who can legally and practically take them.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" {...clockAttribute()}>
      <body>{children}</body>
    </html>
  );
}
