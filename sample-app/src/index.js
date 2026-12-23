import { createServer } from "node:http";
import { formatGreeting, parsePort } from "./util.js";

const port = parsePort(process.env.PORT);
const apiKey = process.env.SAMPLE_API_KEY;
const region = process.env.SAMPLE_REGION ?? "local";

export function startServer() {
  const server = createServer((req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, region, hasKey: Boolean(apiKey) }));
      return;
    }
    res.writeHead(200, { "content-type": "text/plain" });
    res.end(formatGreeting("night shift"));
  });
  server.listen(port);
  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startServer();
}
