"use client";

import { useState } from "react";
import { callApi, useAction } from "@/components/api";
import { money, shortHours } from "@/lib/format";
import { clockText, dateOf, longDate } from "@/lib/time";
import type { OfferView } from "@/server/offers";
import { AskRecruiter } from "./AskRecruiter";

const HEADLINE: Record<OfferView["state"], (name: string) => string> = {
  open: (name) => `${name}, can you take this shift?`,
  yours: (name) => `${name}, the shift is yours`,
  declined: () => "Thank you for telling us",
  closed: () => "This shift is taken",
};
/** What happens next. An open offer needs no explanation. */
const NEXT: Record<OfferView["state"], string | null> = {
  open: null,
  yours: "If something changes, tell your recruiter right away.",
  declined: "We will ask the next person and text you about other shifts.",
  closed: "Someone else was faster, or the shift has started. We will text you about the next one.",
};

/** The page behind a text message: when, how much, where, and two buttons for one thumb. */
export function OfferScreen({ first, token }: { first: OfferView; token: string }) {
  const [offer, setOffer] = useState(first);
  const { run, isBusy, error } = useAction();
  const url = `/api/worker/${token}`;
  const post = (path: string, body: unknown) =>
    run(async () => {
      try {
        await callApi(path, "POST", body);
      } finally {
        setOffer(await callApi<OfferView>(url));
      }
    });
  const hasShift = offer.state === "open" || offer.state === "yours";

  return (
    <main className="offer">
      <p className="offer-brand">Corbel Staffing</p>
      <h1>{HEADLINE[offer.state](offer.firstName)}</h1>
      {NEXT[offer.state] && <p className="offer-next">{NEXT[offer.state]}</p>}
      {error && <p className="bad" role="alert">{error}</p>}
      {hasShift && <ShiftFacts offer={offer} />}
      {offer.state === "open" && (
        <>
          <AskRecruiter sent={offer.message} isBusy={isBusy} onSend={(text) => post(`${url}/message`, { text })} />
          <div className="offer-answer">
            <button className="btn btn-primary" disabled={isBusy} onClick={() => post(url, { answer: "yes" })}>Yes, I will take it</button>
            <button className="btn" disabled={isBusy} onClick={() => post(url, { answer: "no" })}>I can&apos;t</button>
          </div>
        </>
      )}
    </main>
  );
}

function ShiftFacts({ offer }: { offer: OfferView }) {
  const { pay } = offer;
  const endsNextDay = dateOf(offer.endsAt) !== dateOf(offer.startsAt);
  const overtime = pay.overtimeMinutes ? `, ${shortHours(pay.overtimeMinutes)} at ${money(pay.overtimeHourly)}` : "";
  return (
    <>
      <section className="offer-time">
        <h2>{longDate(offer.startsAt)}</h2>
        <p><strong>{clockText(offer.startsAt)}</strong><span>{`to ${clockText(offer.endsAt)}${endsNextDay ? `, ${longDate(offer.endsAt)}` : ""}`}</span></p>
      </section>
      <dl className="offer-facts">
        <div><dt>{money(pay.total)}<small>before taxes</small></dt><dd>{`${money(pay.hourly)} an hour${overtime}`}</dd></div>
        <div><dt>{offer.site}</dt><dd>{`${offer.district}, about ${offer.driveMinutes} min by car`}</dd></div>
        <div><dt>{offer.role}</dt><dd>{`${shortHours(offer.workMinutes)} of work, ${offer.breakMinutes ? `${offer.breakMinutes} min break` : "no break"}`}</dd></div>
        <div><dt>Bring</dt><dd>{offer.bring}</dd></div>
      </dl>
    </>
  );
}
