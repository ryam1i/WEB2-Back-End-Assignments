import { appendFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOG_FILE = path.join(__dirname, '..', 'logs', 'requests.log');

export function logRequest(req, res, next) {
    const startTime = Date.now();

    res.on('finish', async () => {
        const duration = Date.now() - startTime;

        const log = `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`;

        console.log(log);

        try {
            await appendFile(LOG_FILE, log + '\n', 'utf-8');
        } catch (error) {
            console.error('Logger error:', error);
        }
    });

    next();
}
