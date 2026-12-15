// L033-recursion tests

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { rego } from '../src/index.js';

const cases = [
  // Direct recursion
  {
    id: 'L033-recursion.ex1',
    modules: ['package test\n\np if { p }\n'],
    query: 'data.test.p',
    strict: false,
    expectError: { code: 'rego_recursion_error' }
  },
  // Indirect recursion
  {
    id: 'L033-recursion.ex2',
    modules: ['package test\n\np if { q }\nq if { p }\n'],
    query: 'data.test.p',
    strict: false,
    expectError: { code: 'rego_recursion_error' }
  },
  // Function recursion
  {
    id: 'L033-recursion.ex3',
    modules: ['package test\n\nf(x) := f(x)\n'],
    query: 'data.test.f(1) = x',
    strict: false,
    expectError: { code: 'rego_recursion_error' }
  },
  // Mutual function recursion
  {
    id: 'L033-recursion.ex4',
    modules: ['package test\n\nf(x) := g(x)\ng(x) := f(x)\n'],
    query: 'data.test.f(1) = x',
    strict: false,
    expectError: { code: 'rego_recursion_error' }
  },
  // Non-recursive (should pass)
  {
    id: 'L033-recursion.ex5',
    modules: ['package test\n\np if { q }\nq if { true }\n'],
    query: 'data.test.p',
    strict: false,
    expect: [{ expressions: [{ text: 'data.test.p', value: true }] }]  // p is true
  },
  // Self-recursion with base case (should still be flagged as recursive in OPA)
  {
    id: 'L033-recursion.ex6',
    modules: ['package test\n\np(x) if { x = 0 }\np(x) if { y := x - 1; p(y) }\n'],
    query: 'data.test.p(1)',
    strict: false,
    expectError: { code: 'rego_recursion_error' }
  }
];

async function runCase(c) {
  const arg = { modules: c.modules, query: c.query, strict: c.strict === true };
  if (c.data !== undefined) arg.data = c.data;
  if (c.input !== undefined) arg.input = c.input;
  try {
    const result = rego(arg);
    return { result: JSON.parse(result) };
  } catch (err) {
    if (err.name === 'RegoError') {
      return { error: { code: err.code, message: err.message } };
    }
    throw err;
  }
}

async function main() {
  let passed = 0;
  let failed = 0;
  for (const c of cases) {
    const result = await runCase(c);
    let match = false;
    if (c.expectError) {
      match = result.error && result.error.code === c.expectError.code;
    } else {
      match = JSON.stringify(result.result) === JSON.stringify(c.expect);
    }
    if (match) {
      console.log(`✓ ${c.id}`);
      passed++;
    } else {
      console.log(`✗ ${c.id}`);
      console.log(`  Expected error: ${JSON.stringify(c.expectError)}`);
      console.log(`  Expected result: ${JSON.stringify(c.expect)}`);
      console.log(`  Got: ${JSON.stringify(result)}`);
      failed++;
    }
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main();