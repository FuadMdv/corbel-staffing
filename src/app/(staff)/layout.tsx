import type { ReactNode } from "react";
import { AppFrame } from "@/components/AppFrame";
import { requirePerson, STAFF } from "@/server/session";

export default async function StaffLayout({ children }: { children: ReactNode }) {
  return <AppFrame person={await requirePerson(STAFF)}>{children}</AppFrame>;
}
