import { isIP } from "node:net";

const normalizeIp = (address) =>
  address?.trim().toLowerCase().replace(/^::ffff:(?=\d)/, "");

export function pollClientIp(req) {
  const peer = req.socket?.remoteAddress;
  if (!peer || !isIP(peer)) return undefined;

  const trusted = new Set([
    "127.0.0.1",
    "::1",
    ...(process.env.POLL_TRUSTED_PROXY_IPS || "").split(",").map(normalizeIp),
  ]);
  const forwarded = req.get("x-forwarded-for")?.split(",") || [];
  let address = peer;
  // Proxies must append the address of their immediate peer or replace the header.
  for (
    let index = forwarded.length - 1;
    index >= 0 && trusted.has(normalizeIp(address));
    index--
  ) {
    const previous = normalizeIp(forwarded[index]);
    if (!isIP(previous)) break;
    address = previous;
  }
  return address;
}
