  

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'assets.json');


let writeQueue = Promise.resolve();


async function readAssets() {
  let text;

  try {
    text = await readFile(DATA_FILE, 'utf-8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      await mkdir(DATA_DIR, { recursive: true });
      await writeFile(DATA_FILE, '[]', 'utf-8');
      return [];
    }
    throw error; 
  }

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Data file contains invalid JSON');
  }

  if (!Array.isArray(data)) {
    throw new Error('Data file must contain a JSON array');
  }

  return data;
}

async function writeAssets(assets) {
  await writeFile(DATA_FILE, JSON.stringify(assets, null, 2), 'utf-8');
}

export async function getAll() {
  return readAssets();
}

export async function getById(id) {
  const assets = await readAssets();
  return assets.find((asset) => asset.id === id);
}


export function create(data) {
  const task = writeQueue.then(async () => {
    const assets = await readAssets();
    const newAsset = { ...data, id: randomUUID() };
    assets.push(newAsset);
    await writeAssets(assets);
    return newAsset;
  });

  writeQueue = task.catch(() => {});
  return task;
}
