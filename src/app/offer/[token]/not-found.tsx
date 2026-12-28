import { Brand } from "@/components/Brand";

export default function OfferNotFound() {
  return (
    <main className="offer">
      <Brand />
      <h1>We could not find this offer</h1>
      <p className="offer-next">Please open the newest link in your messages, or ask your recruiter.</p>
    </main>
  );
}
