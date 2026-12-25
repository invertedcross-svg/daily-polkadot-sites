// New host features that nobody has seen working on a phone yet. Each switch is off, and off means
// the path that is proven. Turn one on, test it on a phone, then keep it or turn it back.

export const SWITCHES = {
  // UNPROVEN on a phone: rooms with an inline PNG icon appear in Chats (a refusal retries without the icon).
  roomIcon: false,
  // UNPROVEN on a phone: a Custom card draws its buttons in the room, and a press reaches the worker.
  cardButtons: false,
  // UNPROVEN on a phone: signing.createAndSubmitTransaction sends a contract call, and the fee is covered.
  trackedSend: false,
  // UNPROVEN on a phone: system.getProductContext gives the name that getProductAccount accepts (needed by preview deploys).
  productContext: false,
  // UNPROVEN on a phone: polkadotapp://chat?chatId=<hex> opens the product's room (Android only).
  roomLink: false,
};
