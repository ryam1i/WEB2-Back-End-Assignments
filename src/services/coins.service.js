import * as repository from '../repositories/coins.repository.js';

export async function getAll() {
  return repository.findAll();
}
