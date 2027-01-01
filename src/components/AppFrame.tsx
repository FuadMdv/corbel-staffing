import { Building2, CalendarCheck2, ChartNoAxesColumn, Inbox, UserRoundCheck, UsersRound } from "lucide-react";
import type { ReactNode } from "react";
import { SAMPLE_PEOPLE } from "@/data/accounts";
import { getStore } from "@/data/store";
import { waitingOrders } from "@/server/orders";
import { isDemo, type Person } from "@/server/session";
import { SignOut } from "./sign-in/SignOut";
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

/** Menu and person around every signed-in screen. The demo can switch between people. */
export async function AppFrame({ person, children }: { person: Person; children: ReactNode }) {
  return (
    <Shell items={await menuFor(person)} person={isDemo() ? <PersonSwitch current={person} accounts={SAMPLE_PEOPLE} /> : <SignOut name={person.name} />}>
      {children}
    </Shell>
  );
}
