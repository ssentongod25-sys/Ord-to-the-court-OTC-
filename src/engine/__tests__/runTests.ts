import { runAllAutomatedTests } from './simTests';

const results = runAllAutomatedTests();
let failed = 0;

console.log('=== ORD TO THE COURT (OTC) AUTOMATED QA SUITE ===');
for (const r of results) {
  const status = r.passed ? 'PASS' : 'FAIL';
  console.log(`[${status}] (${r.category}) ${r.name} -> ${r.details}`);
  if (!r.passed) failed++;
}

if (failed > 0) {
  console.error(`\n${failed} test(s) failed.`);
  process.exit(1);
} else {
  console.log(`\nAll ${results.length} automated tests passed.`);
}
