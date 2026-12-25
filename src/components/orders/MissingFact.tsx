"use client";

import { useState, type FormEvent } from "react";
import type { OpenQuestion, OrderContext, RequestLine, LineField } from "@/lib/orders";
import { LineControl } from "./LineControl";

type MissingFactProps = { question: OpenQuestion; context: OrderContext; onAnswer: (value: RequestLine[LineField]) => void };

/** One question the email leaves open. Sites are buttons; other facts are typed in and then saved. */
export function MissingFact({ question, context, onAnswer }: MissingFactProps) {
  const [value, setValue] = useState<RequestLine[LineField]>(null);
  const save = (event: FormEvent) => {
    event.preventDefault();
    onAnswer(value);
  };
  return (
    <form className="missing-fact" data-field={question.field} onSubmit={save}>
      <h3>{question.text}</h3>
      <div>
        {question.field === "siteId" ? (
          context.sites.map((site) => <button key={site.id} type="button" className="btn" onClick={() => onAnswer(site.id)}>{site.name}</button>)
        ) : (
          <>
            <span className="field"><LineControl field={question.field} value={value} context={context} onChange={setValue} /></span>
            <button className="btn" disabled={value === null}>Save</button>
          </>
        )}
      </div>
    </form>
  );
}
