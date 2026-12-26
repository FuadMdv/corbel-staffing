/** What the work looks like at each client. Photos from Unsplash, linked and not copied, as its license asks. */
const CLIENT_PHOTOS: Record<string, string> = {
  redfern: "1553413077-190dd305871c",
  fennick: "1663841365334-06805f34af15",
  larkmoor: "1530037335614-e68828dcf258",
  ostrander: "1758873263528-6dbd0422cf84",
  tallow: "1652211955967-99c892925469",
  brightwell: "1700165644892-3dd6b67b25bc",
};

/** Cut to twice the size on the page, for sharp screens. */
export const clientPhoto = (clientId: string, width: number, height: number) =>
  `https://images.unsplash.com/photo-${CLIENT_PHOTOS[clientId]}?w=${width * 2}&h=${height * 2}&fit=crop&q=70&auto=format`;
