export type TextMessage = { workerId: string; text: string };

export interface Sms {
  send(message: TextMessage): Promise<void>;
}

/** Keeps messages in memory. Nothing leaves the computer until a real provider is plugged in here. */
export const sentTexts: TextMessage[] = [];
export const memorySms: Sms = {
  async send(message) {
    sentTexts.push(message);
  },
};
