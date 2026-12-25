import { callApi, useAction } from "@/components/api";

/** Everything a recruiter can do with one seat. The screen loads again after each step. */
export function useSeatActions(seatId: string, onChanged: () => void | Promise<void>) {
  const { run, isBusy, error } = useAction();
  const post = (url: string, body?: unknown) =>
    run(async () => {
      try {
        await callApi(url, "POST", body);
      } finally {
        // Also after a refusal: it usually means the schedule has changed.
        await onChanged();
      }
    });
  return {
    isBusy,
    error,
    send: (firstWorkerId: string) => post(`/api/seats/${seatId}/offers`, { firstWorkerId }),
    answer: (offerId: string, answer: "yes" | "no") => post(`/api/offers/${offerId}`, { answer }),
    askNext: () => post(`/api/seats/${seatId}/next`),
    release: () => post(`/api/seats/${seatId}/release`),
  };
}
