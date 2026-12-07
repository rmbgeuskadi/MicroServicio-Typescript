import type { Algorithm } from "./types.js";

/** Dos matrices cuadradas n × n guardadas por filas en un Float64Array. */
export interface MatmulInput {
  readonly n: number;
  readonly a: Float64Array;
  readonly b: Float64Array;
}

// Conserva el resultado entre ejecuciones para que el cálculo se consuma.
const resultSink: { value: Float64Array } = { value: new Float64Array(0) };

/** Multiplicación clásica de matrices con tres bucles anidados. */
export const matmul: Algorithm<MatmulInput> = {
  name: "matmul",

  generateInput(size: number) {
    return { n: size, a: randomMatrix(size), b: randomMatrix(size) };
  },

  run({ n, a, b }) {
    resultSink.value = multiply(a, b, n);
  },
};

/** Devuelve C = A × B para matrices n × n guardadas por filas. */
export function multiply(
  a: Float64Array,
  b: Float64Array,
  n: number,
): Float64Array {
  if (a.length !== n * n || b.length !== n * n) {
    throw new RangeError(`Se esperaban ${n * n} elementos por matriz`);
  }
  const c = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      let sum = 0;
      for (let k = 0; k < n; k++) {
        sum += a[i * n + k] * b[k * n + j];
      }
      c[i * n + j] = sum;
    }
  }
  return c;
}

/** Matriz n × n con valores aleatorios en [0, 1). */
function randomMatrix(n: number): Float64Array {
  const m = new Float64Array(n * n);
  for (let i = 0; i < m.length; i++) m[i] = Math.random();
  return m;
}
