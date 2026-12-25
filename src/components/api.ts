"use client";

import { useState } from "react";

/** Calls one of our own routes and turns a refusal into an Error with the server's plain message. */
export async function callApi<T = unknown>(url: string, method: "GET" | "POST" | "DELETE" = "GET", body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null);
  if (!response) throw new Error("No connection. Please try again");
  const answer = await response.json().catch(() => null);
  if (!response.ok) throw new Error(answer?.error ?? "Something went wrong. Please try again");
  return answer as T;
}

/** Runs one action at a time and keeps its error for the screen. */
export function useAction() {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<unknown>) => {
    setIsBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again");
    } finally {
      setIsBusy(false);
    }
  };
  return { run, isBusy, error, clearError: () => setError(null) };
}
