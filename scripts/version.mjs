import { readFileSync, writeFileSync } from 'node:fs';

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const config = readJson('app.json');
const manifest = readJson('package.json');
const lock = readJson('package-lock.json');
const [next, ...extra] = process.argv.slice(2);

function versionCode(version) {
  if (!/^(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})$/.test(version)) {
    throw new Error('Une version stable majeure.mineure.correctif est requise.');
  }
  const [major, minor, patch] = version.split('.').map(Number);
  const code = major * 1_000_000 + minor * 1_000 + patch;
  if (code < 1 || code > 2_100_000_000) throw new Error('Version Android hors limites.');
  return code;
}

const current = config.expo.version;
const code = versionCode(current);
if (extra.length || code !== config.expo.android.versionCode || current !== manifest.version ||
    current !== lock.version || current !== lock.packages[''].version ||
    config.expo.android.package !== 'com.tlamart.pao0299') {
  throw new Error('Version ou identifiant Android incohérent dans les fichiers du projet.');
}

if (!next) {
  console.log(`${current} ${code}`);
} else {
  const nextCode = versionCode(next);
  if (nextCode <= code) throw new Error('La nouvelle version doit augmenter le versionCode Android.');
  config.expo.version = manifest.version = lock.version = lock.packages[''].version = next;
  config.expo.android.versionCode = nextCode;
  for (const [file, value] of [['app.json', config], ['package.json', manifest], ['package-lock.json', lock]]) {
    writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
  }
  console.log(`${next} ${nextCode}`);
}
