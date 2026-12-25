"use client";

import { ScanText } from "lucide-react";
import { useState, type FormEvent } from "react";
import { callApi, useAction } from "@/components/api";
import { Drawer } from "@/components/Drawer";

type PasteEmailProps = { clients: { id: string; name: string }[]; canRead: boolean; onClose: () => void; onAdded: (orderId: string) => Promise<void> };

export function PasteEmail({ clients, canRead, onClose, onAdded }: PasteEmailProps) {
  const [clientId, setClientId] = useState(clients[0]?.id ?? "");
  const [text, setText] = useState("");
  const { run, isBusy, error } = useAction();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => onAdded((await callApi<{ id: string }>("/api/orders", "POST", { clientId, text })).id));
  };

  return (
    <Drawer title="Paste an email" onClose={onClose}>
      <form className="paste" onSubmit={submit}>
        <label className="field">
          <span>Client</span>
          <select value={clientId} onChange={(e) => setClientId(e.target.value)}>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Email</span>
          <textarea rows={12} required minLength={10} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        {error && <p className="bad" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={!canRead || isBusy}><ScanText /> {isBusy ? "Reading" : "Read the email"}</button>
        <small>{canRead ? "Claude fills in the request. You check it before anything is added." : "Reading new emails is off right now. The saved emails show how it works."}</small>
      </form>
    </Drawer>
  );
}
