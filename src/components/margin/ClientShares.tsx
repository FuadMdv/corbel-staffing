import { Goal } from "lucide-react";
import { ClientPhoto } from "@/components/ClientPhoto";
import { CardHead } from "@/components/ui";
import { percent } from "@/lib/format";
import type { MarginView } from "@/server/company";

type ClientSharesProps = { clients: MarginView["clients"]; target: number; openId: string | null; onOpen: (clientId: string) => void };

/** What share of its bill each client leaves us, as bars that end before or after the goal. */
export function ClientShares({ clients, target, openId, onOpen }: ClientSharesProps) {
  const byShare = [...clients].sort((a, b) => b.share - a.share);
  const longest = Math.max(target, ...clients.map((c) => c.share));
  const place = (share: number) => `${(share / longest) * 100}%`;
  return (
    <section className="card client-shares" style={{ "--goal": place(target) } as React.CSSProperties}>
      <CardHead icon={<Goal />} title="Margin by client"><p className="quiet">Goal {percent(target)}</p></CardHead>
      <ul>
        {byShare.map((client) => (
          <li key={client.id}>
            <button aria-pressed={client.id === openId} data-below={client.share < target || undefined} onClick={() => onOpen(client.id)}>
              <ClientPhoto clientId={client.id} width={64} height={44} />
              <span>{client.name}</span>
              <span className="share-bar"><i style={{ width: place(client.share) }} /></span>
              <b>{percent(client.share)}</b>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
