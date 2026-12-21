import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOG_DIR = path.join(__dirname, '..', '..', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'requests.log');

export default function logger(req, res, next) {
  const startTime = Date.now();

  res.on('finish', async () => {
    const duration = Date.now() - startTime;
    const line = `[${new Date().toISOString()}] ${req.id} ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`;

    console.log(line);

    try {
      await mkdir(LOG_DIR, { recursive: true });
      await appendFile(LOG_FILE, line + '\n', 'utf-8');
    } catch (error) {
      console.error('Logger error:', error);
    }
  });

  next();
}
