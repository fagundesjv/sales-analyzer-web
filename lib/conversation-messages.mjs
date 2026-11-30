// What the team reads in a conversation: the evidence of the reading and what was sent from here, in order and only once.
export function conversationMessages(evidence, history, posted) {
  const entries = evidence.map(msg => ({key:"e-"+msg.externalId,at:msg.occurredAt,evidence:msg}));
  const imported = new Map(entries.map(entry => [entry.evidence.externalId,entry]));
  const receipts = new Map(history.map(msg => [msg.id,msg]));
  for (const msg of posted) {
    const stored = receipts.get(msg.id);
    if (!stored || (stored.status === "sending" && msg.status !== "sending")) receipts.set(msg.id,msg);
  }
  for (const msg of receipts.values()) {
    const match = msg.providerMessageId && imported.get(msg.providerMessageId);
    if (match) match.receipt = msg;
    else entries.push({key:"m-"+msg.id,at:msg.createdAt,receipt:msg});
  }
  return entries.sort((left,right) => Date.parse(left.at) - Date.parse(right.at));
}
