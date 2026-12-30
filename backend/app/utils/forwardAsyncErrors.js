// Express 4 ignores rejected promises, so one failing async handler would exit the process.
export function forwardAsyncErrors(router) {
  for (const layer of router.stack) {
    const { handle, route } = layer;
    if (route) forwardAsyncErrors(route);
    else if (handle.stack) forwardAsyncErrors(handle);
    // Four arguments mark an error handler, which must keep its signature.
    else if (handle.length < 4)
      layer.handle = (req, res, next) => {
        const result = handle(req, res, next);
        result?.catch?.(next);
        return result;
      };
  }
  return router;
}
