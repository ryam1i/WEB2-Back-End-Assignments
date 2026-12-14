
import http from 'node:http';
import { logRequest } from './modules/logger.js';
import { handleRequest } from './modules/router.js';

const PORT = process.env.PORT || 3000;

const server = http.createServer(async (req, res) => {
  logRequest(req, res);
  
  try {
    await handleRequest(req, res);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    }
    res.end(JSON.stringify({ error: 'Internal Server Error' }));
  }
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
