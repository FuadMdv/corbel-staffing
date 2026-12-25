"use client";

import { ChevronsUpDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { callApi, useAction } from "./api";
import { Avatar } from "./ui";

type Account = { id: string; name: string; title: string };

/** The sample accounts, one per role. The menu and every answer from the server change with the person. */
export function PersonSwitch({ current, accounts }: { current: Account; accounts: Account[] }) {
  const router = useRouter();
  const { run, isBusy } = useAction();
  const switchTo = (personId: string) =>
    run(async () => {
      const { home } = await callApi<{ home: string }>("/api/session", "POST", { personId });
      router.push(home);
      router.refresh();
    });

  return (
    <label className="person" title="Sample accounts. Switch to see what each role sees">
      <Avatar name={current.name} />
      <span className="person-name">
        <b>{current.name}</b>
        <small>{current.title}</small>
      </span>
      <ChevronsUpDown />
      <select aria-label="Switch person" value={current.id} disabled={isBusy} onChange={(e) => switchTo(e.target.value)}>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>{`${a.name}, ${a.title}`}</option>
        ))}
      </select>
    </label>
  );
}
