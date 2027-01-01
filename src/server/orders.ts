import { randomUUID } from "node:crypto";
import { uuidOf } from "@/company/ids";
import type { Store } from "@/data/store";
import { canReadNewText, readOrder } from "@/lib/ai";
import { mayCallClaude } from "@/lib/claude-limit";
import { now, today } from "@/lib/clock";
import { lineTimes, questionsFor, type Order, type OrderContext, type RequestLine } from "@/lib/orders";
import type { Client, Shift, Site } from "@/lib/types";
import { AppError } from "./errors";
import type { IncomingEmail } from "./incoming-email";

const contextFor = (client: Client, sites: Site[]): OrderContext => ({
  sites: sites.filter((s) => s.clientId === client.id).map(({ id, name }) => ({ id, name })),
  agreedRoles: client.rates.map((rate) => rate.role),
  today: today(),
});

/** How many orders a person still has to check. */
export const waitingOrders = async (store: Store) => (await store.orders()).filter((order) => order.status === "waiting").length;

export async function ordersView(store: Store) {
  const [orders, clients, sites] = await Promise.all([store.orders(), store.clients(), store.sites()]);
  return {
    canReadNew: canReadNewText(),
    clients: clients.map(({ id, name }) => ({ id, name })),
    orders: orders.flatMap((order) => {
      const client = clients.find((c) => c.id === order.clientId);
      return client ? [{ ...order, clientName: client.name, email: client.contact.email, context: contextFor(client, sites) }] : [];
    }),
  };
}
export type OrdersView = Awaited<ReturnType<typeof ordersView>>;
export type OrderView = OrdersView["orders"][number];

type NewEmail = Pick<Order, "id" | "from" | "subject" | "text">;

/** Claude reads the email. The result waits for a person, like every other order. */
async function readInto(store: Store, client: Client, email: NewEmail): Promise<boolean> {
  if (!(await mayCallClaude())) throw new AppError(409, "Reading new emails is off right now. The saved emails show how it works");
  const receivedAt = now();
  const { sites } = contextFor(client, await store.sites());
  const reading = await readOrder({ text: email.text, receivedAt, sites }).catch((error) => {
    console.error("Could not read an order", error);
    throw new AppError(502, "The email could not be read. Please try again");
  });
  return store.addOrder({
    ...email,
    clientId: client.id,
    receivedAt,
    status: "waiting",
    totalPeople: reading.totalPeople,
    notes: reading.notes,
    lines: reading.lines.map((line, i) => ({ ...line, id: `${email.id}-${i + 1}` })),
  });
}

/** An email somebody pastes in. */
export async function addOrder(store: Store, input: { clientId: string; text: string }) {
  const client = (await store.clients()).find((c) => c.id === input.clientId);
  if (!client) throw new AppError(404, "We could not find this client");
  const id = randomUUID();
  await readInto(store, client, { id, from: client.contact.name, subject: "Pasted email", text: input.text });
  return { id };
}

/** An email from the mailbox. The client is known by the address, and the id comes from the email, so it is taken once. */
export async function takeOrderEmail(store: Store, { messageId, from, name, subject, text }: IncomingEmail) {
  const client = (await store.clients()).find(({ contact }) => contact.email.toLowerCase() === from.toLowerCase());
  if (!client) return "not a client";
  const id = uuidOf(`email ${messageId}`);
  const isHere = (await store.orders()).some((order) => order.id === id);
  if (isHere) return "already here";
  const isAdded = await readInto(store, client, { id, from: name || client.contact.name, subject: subject || "No subject", text });
  return isAdded ? "added" : "already here";
}

export async function confirmOrder(store: Store, orderId: string, lines: RequestLine[]) {
  const [orders, clients, sites] = await Promise.all([store.orders(), store.clients(), store.sites()]);
  const order = orders.find((o) => o.id === orderId);
  const client = clients.find((c) => c.id === order?.clientId);
  if (!order || !client) throw new AppError(404, "We could not find this order");

  // The same questions the screen shows. The server asks them again, because a request can come from anywhere.
  const context = contextFor(client, sites);
  if (lines.some((line) => questionsFor(line, context).length)) throw new AppError(400, "Some questions are still open");

  const shifts = lines.map((line): Shift => {
    const id = randomUUID();
    const seats = Array.from({ length: line.people! }, (_, i) => ({ id: `${id}-${i + 1}`, workerId: null, outcome: "planned" as const, hoursApproved: false }));
    return { id, orderId, siteId: line.siteId!, role: line.role!, ...lineTimes(line)!, seats };
  });
  if (!(await store.confirmOrder(orderId, lines, shifts))) throw new AppError(409, "Someone has already handled this order");
}

export async function setOrderAside(store: Store, orderId: string) {
  if (!(await store.setOrderAside(orderId))) throw new AppError(409, "Someone has already handled this order");
}
