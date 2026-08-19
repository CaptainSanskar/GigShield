import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import fs from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadEnv(file) {
  try {
    const content = fs.readFileSync(file, 'utf8');
    for (const line of content.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)=(.*)$/);
      if (m && !(m[1] in process.env)) {
        process.env[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, '');
      }
    }
  } catch {
    /* .env is optional */
  }
}

loadEnv(resolve(__dirname, '../frontend/.env'));

const { answerFromPolicy } = await import('../frontend/src/policy/index.js');
const { SOURCE_TYPES } = await import('../frontend/src/policy/types.js');

const tests = [
  { name: 'Query about Zomato', question: 'What are the delivery terms for Zomato partners?', expectPolicy: true },
  { name: 'Query about Swiggy', question: 'How does Swiggy handle grievances?', expectPolicy: true },
  { name: 'Query not in policy', question: 'What is the weather like in Mumbai today?', expectPolicy: false },
];

let failures = 0;

async function main() {
  console.log('=== Policy System Test ===\n');

  const url = (process.env.EXPO_PUBLIC_POLICY_SEARCH_URL || '').trim();
  if (!url) {
    console.error('ERROR: EXPO_PUBLIC_POLICY_SEARCH_URL is not set. Start the local policy-search server (node backend/policy-search-local.js) first.\n');
    process.exit(1);
  }

  for (const t of tests) {
    console.log(`--- Test: ${t.name} ---`);
    console.log(`Q: ${t.question}\n`);
    try {
      const result = await answerFromPolicy(t.question);
      console.log(`Source: ${result.sourceType}`);
      console.log(`Answer: ${result.answer.substring(0, 200)}...`);
      console.log(`Sources: ${JSON.stringify((result.sources || []).slice(0, 2))}`);
      console.log('');

      const ok = t.expectPolicy
        ? result.sourceType === SOURCE_TYPES.POLICY && (result.sources || []).length > 0
        : result.sourceType !== SOURCE_TYPES.POLICY;
      if (!ok) {
        failures++;
        console.error(`ASSERTION FAILED: expected sourceType ${t.expectPolicy ? SOURCE_TYPES.POLICY : 'non-policy'} for: ${t.question}`);
      } else {
        console.log('PASS');
      }
      console.log('');
    } catch (err) {
      failures++;
      console.error(`ERROR: ${err.message}\n`);
    }
  }

  console.log(failures === 0 ? '=== All tests passed ===' : `=== ${failures} test(s) failed ===`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch(e => {
  console.error('Fatal:', e);
  process.exit(1);
});
