import { OrdersScreen } from "@/components/orders/OrdersScreen";
import { getStore } from "@/data/store";
import { ordersView } from "@/server/orders";
import { requirePerson, STAFF } from "@/server/session";

export default async function OrdersPage() {
  await requirePerson(STAFF);
  return <OrdersScreen first={await ordersView(getStore())} />;
}
