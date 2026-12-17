// Sets the app version for a test build: node scripts/set-version.mjs 1.0.2 2
import { readFileSync, writeFileSync } from 'node:fs';

const [version, build] = process.argv.slice(2);
const app = JSON.parse(readFileSync('app.json', 'utf8'));
app.expo.version = version;
app.expo.ios = { ...app.expo.ios, buildNumber: String(build) };
writeFileSync('app.json', JSON.stringify(app, null, 2) + '\n');
console.log(`Version ${version} (${build})`);
