"use client";

import { Ban, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { callApi, useAction } from "@/components/api";
import { CardHead } from "@/components/ui";
import { monthDay } from "@/lib/time";
import type { ClientView } from "@/server/company";

type DoNotReturnListProps = { client: ClientView; workers: { id: string; name: string }[] };

/** People this client asked not to send again. The ranking leaves them out from the next look. */
export function DoNotReturnList({ client, workers }: DoNotReturnListProps) {
  const router = useRouter();
  const [isAdding, setIsAdding] = useState(false);
  const [workerId, setWorkerId] = useState("");
  const [reason, setReason] = useState("");
  const { run, isBusy, error } = useAction();
  const url = `/api/clients/${client.id}/do-not-return`;
  const add = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await callApi(url, "POST", { workerId, reason });
      router.refresh();
      setIsAdding(false);
      setWorkerId("");
      setReason("");
    });
  };
  const remove = (id: string) =>
    run(async () => {
      await callApi(url, "DELETE", { workerId: id });
      router.refresh();
    });

  return (
    <section className="card do-not-return">
      <CardHead icon={<Ban />} title="Do not send again" />
      <ul>
        {client.doNotReturn.map((entry) => (
          <li key={entry.workerId}>
            <div>
              {entry.name}
              <small>{`${entry.reason}, ${monthDay(entry.since)}`}</small>
            </div>
            <button className="link" disabled={isBusy} onClick={() => remove(entry.workerId)}>Allow again</button>
          </li>
        ))}
      </ul>
      {!client.doNotReturn.length && <p className="quiet">Nobody. Add a person when the client asks.</p>}
      {error && <p className="bad" role="alert">{error}</p>}
      {isAdding ? (
        <form onSubmit={add}>
          <label className="field">
            <span>Person</span>
            <select required value={workerId} onChange={(e) => setWorkerId(e.target.value)}>
              <option value="">Choose</option>
              {workers.filter((w) => !client.doNotReturn.some((e) => e.workerId === w.id)).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span>What happened</span>
            <input required minLength={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <button className="btn btn-primary" disabled={isBusy}>Add to the list</button>
        </form>
      ) : (
        <button className="btn" onClick={() => setIsAdding(true)}><Plus />Add a person</button>
      )}
    </section>
  );
}
