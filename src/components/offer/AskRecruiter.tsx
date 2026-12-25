import { useState, type FormEvent } from "react";

type AskRecruiterProps = { /** What the worker has already written. */ sent: string | null; isBusy: boolean; onSend: (text: string) => void };

/** A question before the answer. The field opens on a click, so the two answers stay the main thing. */
export function AskRecruiter({ sent, isBusy, onSend }: AskRecruiterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState("");
  const send = (event: FormEvent) => {
    event.preventDefault();
    onSend(text);
  };
  if (sent) return <p className="offer-ask quiet">You wrote: {sent}</p>;
  if (!isOpen) return <p className="offer-ask"><button className="link" onClick={() => setIsOpen(true)}>Ask a question first</button></p>;
  return (
    <form className="offer-ask" onSubmit={send}>
      <input required autoFocus maxLength={300} aria-label="Your question" placeholder="Write to your recruiter" value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn" disabled={isBusy}>Send</button>
    </form>
  );
}
