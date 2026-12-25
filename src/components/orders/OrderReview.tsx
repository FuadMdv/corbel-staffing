"use client";

import { CalendarPlus, Mail, ScanText } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { callApi, useAction } from "@/components/api";
import { CardHead } from "@/components/ui";
import { count } from "@/lib/format";
import { headcountWarning, openQuestions, type LineField, type RequestLine } from "@/lib/orders";
import { longDate } from "@/lib/time";
import type { OrderView } from "@/server/orders";
import { EmailText } from "./EmailText";
import { MissingFact } from "./MissingFact";
import { RequestLineCard } from "./RequestLineCard";

type OrderReviewProps = { order: OrderView; /** The answer comes from a file, because no API key is set. */ isSavedExample: boolean; onDone: () => Promise<void> };

/** The email beside what was read from it, each request marked in its own words. Nothing is added until a person has answered every question. */
export function OrderReview({ order, isSavedExample, onDone }: OrderReviewProps) {
  const [lines, setLines] = useState(order.lines);
  const [activeLineId, setActiveLineId] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const { run, isBusy, error } = useAction();

  const isWaiting = order.status === "waiting";
  const questions = openQuestions(lines, order.context);
  const people = lines.reduce((sum, line) => sum + (line.people ?? 0), 0);
  const warning = headcountWarning(order, lines);
  const days = [...new Set(lines.flatMap((line) => line.date ?? []))].sort();

  const changeLine = (next: RequestLine) => setLines(lines.map((line) => (line.id === next.id ? next : line)));
  const answer = (lineIds: string[], field: LineField, value: RequestLine[LineField]) =>
    setLines(lines.map((line) => (lineIds.includes(line.id) ? { ...line, [field]: value } : line)));
  const finish = (body: unknown) =>
    run(async () => {
      await callApi(`/api/orders/${order.id}`, "POST", body);
      await onDone();
    });
  const copyQuestions = () =>
    run(async () => {
      await navigator.clipboard.writeText(`Hi ${order.from.split(" ")[0]},\n\nA few questions about your order:\n${questions.map((q) => `- ${q.text}`).join("\n")}\n\nThank you`);
      setIsCopied(true);
    });

  return (
    <div className="reading">
      <article className="card email">
        <CardHead icon={<Mail />} title={order.subject} />
        <p className="quiet">{`${order.from}, ${order.email}`}</p>
        <EmailText text={order.text} quotes={lines.map(({ id, quote }) => ({ id, quote }))} activeId={activeLineId} onActive={setActiveLineId} />
      </article>

      <section className="card request" aria-label="What was read">
        <CardHead icon={<ScanText />} title="What Claude read">{isSavedExample && <small>Saved example</small>}</CardHead>
        {lines.map((line) => (
          <RequestLineCard key={line.id} line={line} context={order.context} isLocked={!isWaiting} isActive={line.id === activeLineId} onChange={changeLine} onActive={setActiveLineId} />
        ))}
        {warning && <p className="bad">{warning}</p>}
        {order.notes.map((note) => <p key={note} className="request-note">Not part of the order: {note}</p>)}

        {isWaiting && questions.map((question) => (
          <MissingFact key={`${question.field} ${question.text}`} question={question} context={order.context} onAnswer={(value) => answer(question.lineIds, question.field, value)} />
        ))}

        {error && <p className="bad" role="alert">{error}</p>}
        {isWaiting && (
          <footer>
            <button className="btn btn-primary" disabled={isBusy || questions.length > 0 || !lines.length} onClick={() => finish({ action: "confirm", lines })}>
              <CalendarPlus />
              {people ? `Add ${count(people, "seat")} to the schedule` : "Add to the schedule"}
            </button>
            {questions.length > 0 && <button className="link" onClick={copyQuestions}>{isCopied ? "Copied" : `Copy ${questions.length === 1 ? "the question" : "the questions"}`}</button>}
            <button className="link" disabled={isBusy} onClick={() => finish({ action: "set aside" })}>Set aside</button>
          </footer>
        )}
        {order.status === "confirmed" && (
          <p className="request-done">
            {count(people, "seat")} added.{" "}
            {days.map((day) => <Link key={day} href={`/?day=${day}`}>Open {longDate(day)}</Link>)}
          </p>
        )}
        {order.status === "set aside" && <p className="quiet">Set aside. Nothing was added to the schedule.</p>}
      </section>
    </div>
  );
}
