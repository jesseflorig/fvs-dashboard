export function toNodeHandler(
  handle: (request: Request) => Promise<Response>,
): (req: unknown, res: unknown) => Promise<void>
