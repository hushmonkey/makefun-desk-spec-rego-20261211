// L021-not tests based on spec-rego examples

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { rego } from '../src/index.js';

const cases = [
  // ex1: compositebasedereference/array
  {
    id: 'L021-not.ex1',
    modules: ['package generated\n\np if {\n\tnot data.a[[0]]\n}\n'],
    query: 'data.generated.p = x',
    data: '{"a":[1,2,3,4]}',
    strict: false,
    expect: [{ x: true }]
  },
  // ex2: compositebasedereference/object
  {
    id: 'L021-not.ex2',
    modules: ['package generated\n\np if {\n\tnot data.a[{\"b\": \"c\"}]\n}\n'],
    query: 'data.generated.p = x',
    data: '{"a":[1,2,3,4]}',
    strict: false,
    expect: [{ x: true }]
  },
  // ex3: compositebasedereference/set
  {
    id: 'L021-not.ex3',
    modules: ['package generated\n\np if {\n\tnot data.a[[\"b\"]]\n}\n'],
    query: 'data.generated.p = x',
    data: '{"a":[1,2,3,4]}',
    strict: false,
    expect: [{ x: true }]
  },
  // ex4: negation/neg: constants
  {
    id: 'L021-not.ex4',
    modules: ['package generated\n\np if {\n\tnot true = false\n}\n'],
    query: 'data.generated.p = x',
    strict: false,
    expect: [{ x: true }]
  },
  // ex5: negation/neg: constants
  {
    id: 'L021-not.ex5',
    modules: ['package generated\n\np if {\n\tnot true = true\n}\n'],
    query: 'data.generated.p = x',
    strict: false,
    expect: []
  },
  // ex6: negation/neg: set contains
  {
    id: 'L021-not.ex6',
    modules: ['package generated\n\np if {\n\tnot data.generated.q.v0\n}\n\nq contains x if {\n\tdata.b[x] = v\n}\n'],
    query: 'data.generated.p = x',
    data: '{}',
    strict: false,
    expect: [{ x: true }]
  },
  // ex7: negation/neg: set contains undefined
  {
    id: 'L021-not.ex7',
    modules: ['package generated\n\np if {\n\tnot data.generated.q.v2\n}\n\nq contains x if {\n\tdata.b[x] = v\n}\n'],
    query: 'data.generated.p = x',
    data: '{"b":{"v1":"hello","v2":"goodbye"}}',
    strict: false,
    expect: []
  },
  // ex8: negation/pos: ref with variable
  {
    id: 'L021-not.ex8',
    modules: ['package test\n\np := y if {\n\ty := \"v0\"\n\tnot data.test.q[y]\n}\n\nq contains x if {\n\tdata.b[x] = v\n}\n'],
    query: 'data.test.p = x',
    data: '{"b":{"v1":"hello","v2":"goodbye"}}',
    strict: false,
    expect: [{ x: 'v0' }]
  },
  // ex9: negation/neg: ref with variable
  {
    id: 'L021-not.ex9',
    modules: ['package test\n\np := y if {\n\ty := \"v1\"\n\tnot data.test.q[y]\n}\n\nq contains x if {\n\tdata.b[x] = v\n}\n'],
    query: 'data.test.p = x',
    data: '{"b":{"v1":"hello","v2":"goodbye"}}',
    strict: false,
    expect: []
  },
  // ex10: negation/neg: ref with variable (hit) and virtual doc (miss)
  {
    id: 'L021-not.ex10',
    modules: ['package foo\n\np if {\n\tk := \"p\"\n\tnot data.bar[k]\n}\n', 'package bar\n\np := 7\n'],
    query: 'data.foo.p = x',
    data: '{"bar":{"q":"8"}}',
    strict: false,
    expect: []
  },
  // ex11: negation/neg: ref with variable (miss) and virtual doc (hit)
  {
    id: 'L021-not.ex11',
    modules: ['package foo\n\np if {\n\tk := \"q\"\n\tnot data.bar[k]\n}\n', 'package bar\n\np := 7\n'],
    query: 'data.foo.p = x',
    data: '{"bar":{"q":"8"}}',
    strict: false,
    expect: []
  },
  // ex12: negation/not-body: negated and non-negated unification on same var, calls, rearranged
  {
    id: 'L021-not.ex12',
    modules: ['package negation\n\nimport future.keywords.not\n\np := a if {\n  not a = f(1)\n  a = f(2)\n}\n\nf(x) := x\n'],
    query: 'data.negation.p = x',
    strict: false,
    expect: [{ x: 2 }]
  },
  // ex13: negation/not-body: explicit body, future.keywords wildcard import
  {
    id: 'L021-not.ex13',
    modules: ['package negation\n\nimport future.keywords\n\np if {\n  not {\n    input.a\n    input.b\n  }\n}\n\nq if {\n  not {\n    input.a and input.b\n  }\n}\n\nr if {\n  not (input.a or input.b)\n}\n'],
    query: 'data.negation = x',
    input: '{"a":true}',
    strict: false,
    expect: [{ x: { p: true, q: true } }]
  },
  // ex14: virtualdocs/no suffix: complete incr
  {
    id: 'L021-not.ex14',
    modules: ['package generated\n\np if {\n\tnot data.generated.q\n}\n\nq if {\n\tfalse\n}\n\nq := false\n'],
    query: 'data.generated.p = x',
    data: '{}',
    strict: false,
    expect: [{ x: true }]
  }
];

async function runCase(c) {
  const arg = { modules: c.modules, query: c.query, strict: c.strict === true };
  if (c.data !== undefined) arg.data = c.data;
  if (c.input !== undefined) arg.input = c.input;
  try {
    const result = rego(arg);
    return JSON.parse(result);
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
    const match = JSON.stringify(result) === JSON.stringify(c.expect);
    if (match) {
      console.log(`✓ ${c.id}`);
      passed++;
    } else {
      console.log(`✗ ${c.id}`);
      console.log(`  Expected: ${JSON.stringify(c.expect)}`);
      console.log(`  Got:      ${JSON.stringify(result)}`);
      failed++;
    }
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main();