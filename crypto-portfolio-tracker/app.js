import express from 'express';
import assetsRouter from './src/routes/assets.routes.js';
import notFound from './src/middleware/notFound.js';
import errorHandler from './src/middleware/errorHandler.js';

const app = express();

app.use(express.json());
app.use(express.static('public'));

app.use('/api/assets', assetsRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
