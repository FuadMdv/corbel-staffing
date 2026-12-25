import { Factory, Forklift, Package, PackageSearch, SprayCan, Truck, type LucideIcon } from "lucide-react";
import type { RoleId } from "@/lib/types";

const ICONS: Record<RoleId, LucideIcon> = {
  picker: PackageSearch,
  packer: Package,
  loader: Truck,
  forklift: Forklift,
  line: Factory,
  sanitation: SprayCan,
};

/** The trade of a shift. Its name always stands nearby in words. */
export function RoleIcon({ role }: { role: RoleId }) {
  const Icon = ICONS[role];
  return <Icon aria-hidden="true" />;
}
