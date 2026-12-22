import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// Keep the same precedence for npm start, node server/index.js and local checks.
for (const file of ['.env', '../.env']) {
  dotenv.config({ path: fileURLToPath(new URL(file, import.meta.url)) });
}
