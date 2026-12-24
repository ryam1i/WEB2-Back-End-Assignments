import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import requestId from './src/middleware/requestId.js';
import logger from './src/middleware/logger.js';
import notFound from './src/middleware/notFound.js';
import errorHandler from './src/middleware/errorHandler.js';
import assetsRouter from './src/routes/assets.routes.js';
import coinsRouter from './src/routes/coins.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');

const app = express();

app.use(requestId);
app.use(logger);
app.use(express.json());

app.get('/', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});
app.use(express.static(PUBLIC_DIR));

app.use('/api/assets', assetsRouter);
app.use('/api/coins', coinsRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
