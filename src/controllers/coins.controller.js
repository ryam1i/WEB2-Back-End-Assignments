import * as service from '../services/coins.service.js';

export async function getAll(req, res) {
  res.json(await service.getAll());
}
