# L021-not: Negation

## Summary

Implements the `not` keyword for negation in Rego rule bodies. Negation succeeds when the negated expression is undefined or false (negation as failure).

## Syntax

```rego
not <expression>
```

The `not` keyword can also be used with explicit body syntax:
```rego
not {
  <expression1>
  <expression2>
}
```

## Behavior

- `not expr` succeeds if `expr` evaluates to no results (undefined/false)
- `not expr` fails if `expr` evaluates to at least one result (true)
- Variables bound in the negated expression do not escape the negation scope
- Works with `import future.keywords.not` or `import future.keywords` for explicit body syntax

## Examples

```rego
# Simple negation
p if {
  not data.foo.bar
}

# Negation with comparison
p if {
  not input.x = "admin"
}

# Explicit body syntax (requires future.keywords)
import future.keywords

p if {
  not {
    input.a
    input.b
  }
}
```

## Implementation Notes

- Parser fallback handles `not` keyword when syntax leaf is not implemented
- Core evaluation (`evalNot` in `core/eval.js`) implements negation as failure
- Negated literals are represented as `Expr` with `negated: true`
- The `defineSyntax('literal', 'not', ...)` and `defineNode('Not', ...)` registrations in `src/lang/not.js` provide the leaf's integration points