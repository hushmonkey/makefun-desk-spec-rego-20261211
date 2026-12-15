// L033-recursion: Recursion: rules and functions that depend on themselves, rego_recursion_error.
// The recursion stage: every cycle of the rule graph reported.

import { walk } from '../core/ast-walk.js';
import { CODES, regoError } from '../core/errors.js';
import { landedNode } from '../core/landed.js';
import { refPathText } from '../core/text.js';
import { isNumber } from '../core/value.js';
import { treeNodeAt } from '../compiler/modules.js';
import { dottedName } from './safety/vars.js';
import { defineStage } from '../core/registry.js';

const LEAF = 'L033-recursion';

function groundPrefixOf(ref) {
  const gp = [];
  for (const seg of ref.path) {
    if (seg.kind !== 'Scalar') break;
    gp.push(seg.value);
  }
  return gp;
}

function addRefEdges(ref, sets, list) {
  for (const s of sets) {
    const n = Math.min(ref.path.length, s.path.length);
    let ok = true;
    const binds = [];
    for (let i = 0; i < n; i += 1) {
      const seg = ref.path[i];
      if (seg.kind === 'Scalar') {
        const same = isNumber(seg.value) && isNumber(s.path[i])
          ? seg.value.text === s.path[i].text
          : seg.value === s.path[i];
        if (!same) { ok = false; break; }
      } else if (seg.kind === 'Var') {
        const sv = isNumber(s.path[i]) ? s.path[i].text : JSON.stringify(s.path[i]);
        binds.push(`${seg.name} is ${sv}`);
      }
    }
    if (!ok) continue;
    const may = binds.length > 0;
    const explain = may ? ` (${ref.text} refers to ${refPathText(s.path)} if ${binds.join(' and ')})` : '';
    const prev = list.find((e) => e.to === s.node);
    if (!prev) list.push({ to: s.node, may, explain });
    else if (prev.may && !may) { prev.may = false; prev.explain = ''; }
  }
}

function findShortCycle(start, byNode) {
  const path = [start];
  const edges = [];
  const onPath = new Set([start]);
  const done = new Set();
  const dfs = (cur) => {
    for (const edge of byNode.get(cur)?.edges ?? []) {
      if (edge.to === start) {
        const cycle = [...path, start];
        return cycle.length < 4 ? { cycle, edges: [...edges, edge] } : null;
      }
      if (onPath.has(edge.to) || done.has(edge.to)) continue;
      path.push(edge.to);
      edges.push(edge);
      onPath.add(edge.to);
      const hit = dfs(edge.to);
      if (hit !== null) return hit;
      path.pop();
      edges.pop();
      onPath.delete(edge.to);
    }
    done.add(cur);
    return null;
  };
  return dfs(start);
}

/** The recursion compile stage: checks for recursive rules and functions. */
export function checkRecursion(program) {
  // If the With node has landed, recursion is handled elsewhere (L029-with-docs)
  if (landedNode('With') !== undefined) return;

  const ordered = program.ordered;
  const tree = program.tree;
  if (!ordered || !tree) return;

  const sets = [];
  const byNode = new Map();
  for (const { mod } of ordered) {
    const pkg = mod.package.path.map((s) => s.value);
    for (const rule of mod.rules) {
      const node = treeNodeAt(tree, [...pkg, rule.ref.head.name, ...groundPrefixOf(rule.ref)]);
      if (node?.rules && !byNode.has(node)) {
        const entry = { node, path: node.path, edges: [] };
        byNode.set(node, entry);
        sets.push(entry);
      }
    }
  }
  for (const { mod } of ordered) {
    const pkg = mod.package.path.map((s) => s.value);
    for (const rule of mod.rules) {
      const entry = byNode.get(treeNodeAt(tree, [...pkg, rule.ref.head.name, ...groundPrefixOf(rule.ref)]));
      if (!entry) continue;
      walk([rule], (node) => {
        if (node.kind === 'Ref' && node.head.kind === 'Var' && node.head.name === 'data') {
          addRefEdges(node, sets, entry.edges);
        }
      });
    }
  }
  const errors = [];
  for (const start of sets) {
    const found = findShortCycle(start.node, byNode);
    if (found !== null) {
      const mayEdge = found.edges.find((e) => e.may);
      const kind = mayEdge ? 'may be recursive' : 'is recursive';
      const chain = found.cycle.map((n) => refPathText(byNode.get(n).path)).join(' -> ');
      errors.push(regoError(CODES.recursion, `rule ${refPathText(start.path)} ${kind}: ${chain}${mayEdge?.explain ?? ''}`));
    }
  }
  if (errors.length > 0) {
    throw new (require('../core/errors.js').RegoError)(errors);
  }
}

// Register the recursion compile stage
defineStage('recursion', checkRecursion);
