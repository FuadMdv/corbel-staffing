"use client";

import { ClipboardPaste, Mail, MailCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { callApi } from "@/components/api";
import { Figure, Figures, PageHead } from "@/components/ui";
import { count } from "@/lib/format";
import { clockText, dateOf, shortDate } from "@/lib/time";
import type { OrdersView } from "@/server/orders";
import { OrderReview } from "./OrderReview";
import { PasteEmail } from "./PasteEmail";

const DONE = { confirmed: "On the schedule", "set aside": "Set aside" };

/** Order emails with the number of people they ask for on top, and the open one with everything that was read from it. */
export function OrdersScreen({ first }: { first: OrdersView }) {
  const router = useRouter();
  const [view, setView] = useState(first);
  const [openId, setOpenId] = useState(first.orders.find((o) => o.status === "waiting")?.id ?? first.orders[0]?.id);
  const [isPasting, setIsPasting] = useState(false);
  const open = view.orders.find((o) => o.id === openId);
  const waiting = view.orders.filter((o) => o.status === "waiting").length;

  const reload = async () => {
    setView(await callApi<OrdersView>("/api/orders"));
    // The number in the menu comes from the server layout.
    router.refresh();
  };

  return (
    <div className="page orders">
      <PageHead title={waiting ? `${count(waiting, "order")} to confirm` : "Every order is confirmed"}>
        <button className="btn" onClick={() => setIsPasting(true)}><ClipboardPaste /> Paste an email</button>
      </PageHead>

      <Figures label="Order emails">
        {view.orders.map(({ id, clientName, status, receivedAt, lines }) => {
          const people = lines.reduce((sum, line) => sum + (line.people ?? 0), 0);
          return (
            <Figure
              key={id} icon={status === "waiting" ? <Mail /> : <MailCheck />} name={clientName} note={status === "waiting" ? receivedText(receivedAt) : DONE[status]}
              value={people || "?"} onOpen={() => setOpenId(id)} isOpen={id === openId}
            />
          );
        })}
      </Figures>

      {open ? <OrderReview key={open.id} order={open} isSavedExample={!view.canReadNew} onDone={reload} /> : <p className="quiet">No order emails yet. Paste the first one.</p>}
      {isPasting && (
        <PasteEmail
          clients={view.clients}
          canRead={view.canReadNew}
          onClose={() => setIsPasting(false)}
          onAdded={async (id) => {
            await reload();
            setOpenId(id);
            setIsPasting(false);
          }}
        />
      )}
    </div>
  );
}

const receivedText = (time: string) => `${shortDate(dateOf(time))}, ${clockText(time)}`;
