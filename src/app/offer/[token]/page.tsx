import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OfferScreen } from "@/components/offer/OfferScreen";
import { getStore } from "@/data/store";
import { AppError } from "@/server/errors";
import { offerView } from "@/server/offers";
import { loadSchedule } from "@/server/schedule";

// The link is a private key for one person, so it must stay out of search engines and other sites.
export const metadata: Metadata = { title: "Shift offer", robots: { index: false }, referrer: "no-referrer" };

export default async function OfferPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const schedule = await loadSchedule(getStore());
  const offer = (() => {
    try {
      return offerView(schedule, token);
    } catch (error) {
      if (error instanceof AppError) notFound();
      throw error;
    }
  })();
  return <OfferScreen first={offer} token={token} />;
}
