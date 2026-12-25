import { Check, ExternalLink, Send, X } from "lucide-react";
import { Avatar } from "@/components/ui";
import { clockText } from "@/lib/time";
import type { SeatView } from "@/server/board";

type Offer = SeatView["offers"][number];
type OfferQueueProps = { seat: SeatView; isBusy: boolean; onAnswer: (offerId: string, answer: "yes" | "no") => void; onAskNext: () => void };

const statusOf = (offer: Offer) => (offer.status === "declined" ? `Said no at ${clockText(offer.answeredAt!)}` : `Asked at ${clockText(offer.sentAt!)}`);

/** People being asked, in order. A recruiter reads every text reply and records the answer. */
export function OfferQueue({ seat, isBusy, onAnswer, onAskNext }: OfferQueueProps) {
  const asked = seat.offers.filter((o) => o.status !== "queued");
  const queued = seat.offers.filter((o) => o.status === "queued");
  return (
    <div className="asking">
      <ol className="queue">
        {asked.map((offer) => (
          <li key={offer.id}>
            <div className="person-line">
              <Avatar name={offer.name} />
              <div>
                <h3>{offer.name}</h3>
                <p>{statusOf(offer)}</p>
              </div>
              {offer.link && (
                <a className="offer-link" href={offer.link} target="_blank" rel="noreferrer" aria-label={`Open the page ${offer.name} sees`} title="Open the page they see">
                  <ExternalLink />
                </a>
              )}
            </div>
            {offer.reply && (
              <blockquote>
                {offer.reply.text}
                {offer.reply.reading && <small>{`AI reads it as: ${offer.reply.reading.summary}`}</small>}
              </blockquote>
            )}
            {offer.status === "sent" && (
              <div className="answers">
                <button className="btn" disabled={isBusy} onClick={() => onAnswer(offer.id, "yes")}><Check />Said yes</button>
                <button className="btn" disabled={isBusy} onClick={() => onAnswer(offer.id, "no")}><X />Said no</button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {queued.length > 0 && (
        <div className="up-next">
          <h3>Asked next</h3>
          <ol>
            {queued.map((offer, i) => <li key={offer.id}>{offer.name}{i === 0 && seat.nextSendAt && <span>{clockText(seat.nextSendAt)}</span>}</li>)}
          </ol>
          <button className="btn" disabled={isBusy} onClick={onAskNext}><Send />Ask {queued[0].name.split(" ")[0]} now</button>
        </div>
      )}
    </div>
  );
}
