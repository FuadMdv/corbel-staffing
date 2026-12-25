import { Building2, CalendarCheck2, ChartNoAxesColumn, Inbox, UserRoundCheck, UsersRound, Waypoints } from "lucide-react";
import type { ReactNode } from "react";
import { getStore } from "@/data/store";
import { waitingOrders } from "@/server/orders";
import { PEOPLE, type Person } from "@/server/session";
import { PersonSwitch } from "./PersonSwitch";
import { Shell, type NavItem } from "./Shell";

async function menuFor(person: Person): Promise<NavItem[]> {
  if (person.role === "client") return [{ href: "/client", label: "People and hours", icon: <UsersRound /> }];
  const items: NavItem[] = [
    { href: "/", label: "Tomorrow", icon: <CalendarCheck2 /> },
    { href: "/match", label: "Match", icon: <UserRoundCheck /> },
    { href: "/orders", label: "Orders", icon: <Inbox />, count: await waitingOrders(getStore()) },
    { href: "/workers", label: "Workers", icon: <UsersRound /> },
    { href: "/clients", label: "Clients", icon: <Building2 /> },
  ];
  return person.role === "manager" ? [...items, { href: "/margin", label: "Margin", icon: <ChartNoAxesColumn /> }] : items;
}

/** Menu and person switch around every signed-in screen. */
export async function AppFrame({ person, children }: { person: Person; children: ReactNode }) {
  return (
    <Shell mark={<Waypoints />} items={await menuFor(person)} person={<PersonSwitch current={person} accounts={PEOPLE} />}>
      {children}
    </Shell>
  );
}
