import type { Store } from "@/data/store";
import { AppError } from "./errors";
import { answerAsWorker, messageFromWorker } from "./offers";
import { loadSchedule } from "./schedule";

const YES = /^\s*(yes|y|si|sí)\s*[.!]*\s*$/i;
const NO = /^\s*(no|n)\s*[.!]*\s*$/i;

/**
 * A text a worker sent back, and the words to answer with. A plain yes or no counts like the button on the offer page.
 * Anything else goes to the recruiter: "yes, but I will be late" is not a yes.
 */
export async function takeText(store: Store, workerId: string, text: string): Promise<string> {
  const { offers } = await loadSchedule(store);
  const open = offers.filter((offer) => offer.workerId === workerId && offer.status === "sent").sort((a, b) => b.sentAt!.localeCompare(a.sentAt!));
  if (!open.length) return "There is no open offer for you right now. Please call your recruiter.";

  const says = YES.test(text) ? "yes" : NO.test(text) ? "no" : null;
  if (says && open.length > 1) return "You have more than one open offer. Please answer with the link in the text about the shift you mean.";
  try {
    if (!says) {
      await messageFromWorker(store, open[0].token, text.slice(0, 500));
      return "Thank you. Your recruiter will read this and write back.";
    }
    await answerAsWorker(store, open[0].token, says);
    return says === "yes" ? "The shift is yours. The link in our text has the address and the hours." : "Thank you for telling us. We will ask somebody else.";
  } catch (error) {
    // For example: somebody else was faster.
    if (error instanceof AppError) return `${error.message}.`;
    throw error;
  }
}
