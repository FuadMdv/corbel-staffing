import { getStore } from "@/data/store";
import { AppError } from "@/server/errors";
import { readIncomingEmail } from "@/server/incoming-email";
import { takeOrderEmail } from "@/server/orders";

/** An order email from the agency's mailbox. There is no session here: the signature is the key. */
export async function POST(request: Request) {
  const email = await readIncomingEmail(request);
  if (email instanceof Response) return email;
  try {
    return Response.json({ status: await takeOrderEmail(getStore(), email) });
  } catch (error) {
    // The sender tries again after an error, so nothing is lost while Claude is away.
    if (error instanceof AppError) return Response.json({ error: error.message }, { status: error.status });
    console.error(error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}
