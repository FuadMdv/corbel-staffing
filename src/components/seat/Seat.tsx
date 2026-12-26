import { Clock, MessageSquare, Plus } from "lucide-react";
import { Avatar } from "@/components/ui";
import type { SeatState } from "@/server/board";

const EMPTY = { open: Plus, asking: Clock, reply: MessageSquare };
export const EMPTY_NAME: Record<SeatState, string> = { open: "Empty seat", asking: "Being asked", reply: "New reply" };

/** One place on a shift: the person who has it, or a gap with what is happening about it. */
export function Seat({ worker, state }: { worker: string | null; state: SeatState }) {
  if (worker) return <Avatar name={worker} />;
  const Icon = EMPTY[state];
  return <span className="avatar seat-gap" aria-hidden="true"><Icon /></span>;
}
