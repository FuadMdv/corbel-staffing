import { BadgeCheck, Car, CircleDollarSign, Moon, Send } from "lucide-react";
import { Avatar } from "@/components/ui";
import { count, money, shortHours } from "@/lib/format";
import { DAY } from "@/lib/time";
import type { Candidate } from "@/server/board";

function restText(minutes: number | null) {
  if (minutes === null) return "No other shifts nearby";
  return minutes >= 2 * DAY ? `${count(Math.floor(minutes / DAY), "day")} of rest` : `${shortHours(minutes)} of rest`;
}

function attendanceText({ booked60, shown60 }: Candidate["facts"]) {
  if (!booked60) return "No shifts in 60 days yet";
  return shown60 === booked60 ? `Came to all ${count(booked60, "shift")}` : `Came to ${shown60} of ${booked60} shifts`;
}

type MatchProps = { person: Candidate; isBusy: boolean; onSend: () => void };

/** The best person for an empty seat: three reasons, what the agency keeps, and the offer. */
export function Match({ person, isBusy, onSend }: MatchProps) {
  return (
    <>
      <div className="person-line">
        <Avatar name={person.name} />
        <h3>{person.name}</h3>
        <p><strong>{person.score.total}</strong> of 100</p>
      </div>
      <ul className="reasons">
        <li><Moon />{restText(person.restMinutes)}</li>
        <li><BadgeCheck />{attendanceText(person.facts)}</li>
        <li><Car />{person.facts.driveMinutes} min drive</li>
      </ul>
      <footer className="seat-footer">
        <p><CircleDollarSign />Margin <strong>{money(person.margin.margin)}</strong></p>
        <button className="btn btn-primary" disabled={isBusy} onClick={onSend}><Send />Send offer to {person.name.split(" ")[0]}</button>
      </footer>
    </>
  );
}
