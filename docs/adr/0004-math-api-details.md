# 0004: Details of the math API that the brief leaves open

- **Status:** accepted
- **Date:** 2026-12-10

## Context

Section 6.1 of the [brief](../brief.md) lists the `vec3`, `quat` and `mat4` function names and says they return `out`. It does not give every signature, and a few functions cannot sensibly return `out`.

## Decision

- **Argument order** is `out` first, then inputs, as in gl-matrix. Every function that writes a vector, quaternion or matrix returns its `out` argument.
- **Scalar results** are returned directly: `vec3.dot` and `vec3.length` return numbers.
- **`quat.fromEuler(out, x, y, z, order = 'XYZ')`** takes radians and follows Three.js: the order string lists axes from outermost to innermost, so `'XYZ'` equals `qx * qy * qz`. All six orders are supported, and an unknown order throws.
- **`quat.toAxisAngle(outAxis, q)`** writes the unit axis into `outAxis` and returns the angle in radians, like gl-matrix's `getAxisAngle`. A near-identity rotation gives the axis `[1, 0, 0]` and angle 0.
- **`quat.multiply(out, a, b)`** is the Hamilton product `a * b`, meaning rotate by `b` first, then `a`. `mat4.multiply` uses the same order.
- **`quat.slerp`** always takes the shortest path and returns a normalised result. For nearly identical inputs it falls back to normalised linear interpolation.
- **`mat4.invert(out, a)`** returns `null` for a singular matrix and leaves `out` untouched, like gl-matrix.
- **`mat4.decompose(outT, outQ, outS, m)`** writes all three parts and returns `outQ`. A matrix with a negative determinant is represented by negating the X scale, like Three.js. Shear is not supported.
- **Degenerate input** does not throw in per-frame functions. Normalising a zero vector gives zero, normalising a zero quaternion gives the identity, and inverting a zero quaternion gives zero.
- `create()` functions return `Float32Array`. Every other function accepts either `Float32Array` or plain arrays.

## Consequences

- Anyone used to gl-matrix or Three.js will find the conventions familiar.
- Code that needs the full axis-angle pair from `toAxisAngle` must keep the return value, because it is not written to `out`.
