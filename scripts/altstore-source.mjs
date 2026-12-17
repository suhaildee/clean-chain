// Adds a build to the top of altstore/source.json:
// node scripts/altstore-source.mjs <version> <build> <downloadURL> <size>
import { readFileSync, writeFileSync } from 'node:fs';

const [version, buildVersion, downloadURL, size] = process.argv.slice(2);
const path = 'altstore/source.json';
const source = JSON.parse(readFileSync(path, 'utf8'));
const app = source.apps[0];
app.versions = [
  {
    version,
    buildVersion,
    date: new Date().toISOString().slice(0, 10),
    localizedDescription: `Test build ${version}.`,
    downloadURL,
    size: Number(size),
    minOSVersion: '16.4',
  },
  ...app.versions.filter((v) => v.version !== version),
].slice(0, 10);
writeFileSync(path, JSON.stringify(source, null, 2) + '\n');
console.log(`AltStore source now offers ${version}`);
