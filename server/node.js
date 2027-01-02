// Plain JavaScript, because the project has no Node type definitions.
const MAX_BODY = 10_000

/** Runs a standard request handler inside Node's HTTP server. */
export function toNodeHandler(handle) {
  return async (req, res) => {
    try {
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > MAX_BODY) {
          res.writeHead(413, { Connection: 'close' }).end()
          return
        }
        chunks.push(chunk)
      }
      const response = await handle(new Request(`http://gateway${req.url}`, {
        method: req.method,
        headers: Object.entries(req.headers).filter(([, value]) => typeof value === 'string'),
        body: chunks.length > 0 ? Buffer.concat(chunks) : undefined,
      }))
      res.writeHead(response.status, Object.fromEntries(response.headers))
      if (!response.body) {
        res.end()
        return
      }
      const reader = response.body.getReader()
      res.on('close', () => reader.cancel())
      for (let part = await reader.read(); !part.done; part = await reader.read()) res.write(part.value)
      res.end()
    } catch (error) {
      console.error(`Request failed: ${error.message}`)
      if (res.headersSent) res.destroy()
      else res.writeHead(400).end()
    }
  }
}
