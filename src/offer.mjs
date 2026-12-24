/** Returns why the agent must not sign this 402 offer, or null when it is within the limits. */
export function offerProblem(required, limits) {
  if (required.accepts?.length !== 1) return "the seller must make exactly one offer";
  const [offer] = required.accepts;
  if (offer.scheme !== "exact") return `scheme ${offer.scheme}`;
  if (offer.network !== limits.network) return `network ${offer.network}`;
  if (offer.asset !== limits.asset) return `asset ${offer.asset}`;
  if (offer.payTo !== limits.payTo) return `payTo ${offer.payTo} is not the pinned address`;
  if (!/^\d+$/.test(offer.amount) || BigInt(offer.amount) > limits.maxAmount) return `price ${offer.amount} is above ${limits.maxAmount}`;
  return null;
}
