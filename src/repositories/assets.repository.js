import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'assets.json');
const TEMP_FILE = DATA_FILE + '.tmp';

let writeQueue = Promise.resolve();

async function readAssets() {
  let text;

  try {
    text = await readFile(DATA_FILE, 'utf-8');
  } catch (error) {
    if (error.code === 'ENOENT') {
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
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(TEMP_FILE, JSON.stringify(assets, null, 2), 'utf-8');
  await rename(TEMP_FILE, DATA_FILE);
}

function enqueue(job) {
  const task = writeQueue.then(job);
  writeQueue = task.catch(() => {});
  return task;
}

export async function findAll() {
  return readAssets();
}

export async function findById(id) {
  const assets = await readAssets();
  return assets.find((asset) => asset.id === id) || null;
}

export function save(asset) {
  return enqueue(async () => {
    const assets = await readAssets();
    const index = assets.findIndex((item) => item.id === asset.id);

    if (index === -1) {
      assets.push(asset);
    } else {
      assets[index] = asset;
    }

    await writeAssets(assets);
    return asset;
  });
}

export function replaceAll(assets) {
  return enqueue(async () => {
    await writeAssets(assets);
    return assets;
  });
}
