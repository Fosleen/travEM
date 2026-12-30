export async function shutdown({ server, stops, close }) {
  const requestsDone = new Promise((resolve) => server.close(resolve));
  server.closeIdleConnections();
  await Promise.allSettled([requestsDone, ...stops.map((stop) => stop?.())]);
  await close();
}
