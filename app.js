import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { logRequest } from './modules/logger.js';
import assetsRouter from './src/routes/assets.routes.js';
import notFound from './src/middleware/notFound.js';
import errorHandler from './src/middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();

app.use(logRequest);
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/assets', assetsRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
