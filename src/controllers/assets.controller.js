import * as service from '../services/assets.service.js';

export async function getAll(req, res) {
  res.json(await service.getAll(req.query));
}

export async function getStats(req, res) {
  res.json(await service.getStats());
}

export async function getById(req, res) {
  res.json(await service.getById(req.params.id));
}

export async function create(req, res) {
  res.status(201).json(await service.create(req.body));
}

export async function replace(req, res) {
  res.json(await service.replace(req.params.id, req.body));
}

export async function patch(req, res) {
  res.json(await service.patch(req.params.id, req.body));
}

export async function remove(req, res) {
  await service.remove(req.params.id);
  res.status(204).end();
}
