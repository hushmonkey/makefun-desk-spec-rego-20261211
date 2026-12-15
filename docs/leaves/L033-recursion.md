# L033-recursion: Recursion Detection

## Summary

Implements compile-time detection of recursive rules and functions. Reports `rego_recursion_error` for every cycle in the rule graph.

## Behavior

- Detects direct recursion: `p :- p`
- Detects indirect recursion: `p :- q; q :- p`
- Detects function recursion: `f(x) := f(x)` or mutual `f(x) := g(x); g(x) := f(x)`
- Reports error with the rule path and cycle chain
- Runs as the `recursion` compile stage (after `safety`, before `types`)

## Error Format

```
rule data.pkg.name is recursive: data.pkg.a -> data.pkg.b -> data.pkg.a
rule data.pkg.name may be recursive: data.pkg.a -> data.pkg.b -> data.pkg.a (if conditions)
```

## Implementation

- Registers the `recursion` compile stage via `defineStage('recursion', checkRecursion)`
- Builds rule graph from program's ordered modules and rule tree
- Uses DFS to find cycles in the graph
- Reports all cycles found, shortest first

## Integration

The recursion stage is skipped if the `With` node has landed (L029-with-docs handles recursion in that case).