import { describe, expect, it } from "vitest";
import { matmul, multiply } from "../../src/algorithms/matmul.js";
import { registry } from "../../src/algorithms/registry.js";

function mat(values: number[]): Float64Array {
  return Float64Array.from(values);
}

/** Producto con arrays de arrays, sin aritmética de índices planos. */
function referenceMultiply(
  a: Float64Array,
  b: Float64Array,
  n: number,
): number[] {
  const A = toRows(a, n);
  const B = toRows(b, n);
  const result: number[] = [];
  for (const row of A) {
    for (let j = 0; j < n; j++) {
      result.push(row.reduce((sum, x, k) => sum + x * B[k][j], 0));
    }
  }
  return result;
}

/** Convierte una matriz plana guardada por filas en un array de filas. */
function toRows(m: Float64Array, n: number): number[][] {
  const rows: number[][] = [];
  for (let i = 0; i < n; i++) {
    rows.push(Array.from(m.subarray(i * n, i * n + n)));
  }
  return rows;
}

describe("matmul", () => {
  it("multiplica matrices 1 × 1", () => {
    expect(Array.from(multiply(mat([3]), mat([4]), 1))).toEqual([12]);
  });

  it("deja igual una matriz al multiplicarla por la identidad", () => {
    const a = mat([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const id = mat([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    expect(Array.from(multiply(a, id, 3))).toEqual(Array.from(a));
    expect(Array.from(multiply(id, a, 3))).toEqual(Array.from(a));
  });

  it("multiplica una 2 × 2 calculada a mano", () => {
    // [1 2]   [5 6]   [19 22]
    // [3 4] × [7 8] = [43 50]
    const c = multiply(mat([1, 2, 3, 4]), mat([5, 6, 7, 8]), 2);
    expect(Array.from(c)).toEqual([19, 22, 43, 50]);
  });

  it("multiplica una 3 × 3 calculada a mano", () => {
    // [1 2 3]   [9 8 7]   [ 30  24 18]
    // [4 5 6] × [6 5 4] = [ 84  69 54]
    // [7 8 9]   [3 2 1]   [138 114 90]
    const c = multiply(
      mat([1, 2, 3, 4, 5, 6, 7, 8, 9]),
      mat([9, 8, 7, 6, 5, 4, 3, 2, 1]),
      3,
    );
    expect(Array.from(c)).toEqual([30, 24, 18, 84, 69, 54, 138, 114, 90]);
  });

  it("devuelve ceros al multiplicar por la matriz nula", () => {
    const a = mat([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const zeros = new Float64Array(9);
    expect(Array.from(multiply(a, zeros, 3))).toEqual(new Array(9).fill(0));
  });

  it("falla si alguna matriz no tiene n · n elementos", () => {
    const ok = mat([1, 2, 3, 4]);
    const short = mat([1, 2, 3]);
    expect(() => multiply(short, ok, 2)).toThrow(RangeError);
    expect(() => multiply(ok, short, 2)).toThrow(RangeError);
  });

  it("coincide con una implementación de referencia en matrices aleatorias", () => {
    const { n, a, b } = matmul.generateInput(30);
    const expected = referenceMultiply(a, b, n);
    const actual = multiply(a, b, n);

    expect(actual).toBeInstanceOf(Float64Array);
    expect(actual).toHaveLength(n * n);
    for (let i = 0; i < n * n; i++) {
      expect(actual[i]).toBeCloseTo(expected[i], 10);
    }
  });

  it("genera dos matrices n × n en Float64Array con valores en [0, 1)", () => {
    const { n, a, b } = matmul.generateInput(50);
    expect(n).toBe(50);
    for (const m of [a, b]) {
      expect(m).toBeInstanceOf(Float64Array);
      expect(m).toHaveLength(2500);
      expect(m.every((x) => x >= 0 && x < 1)).toBe(true);
    }
  });

  it("ejecuta el algoritmo sin modificar las matrices de entrada", () => {
    const input = matmul.generateInput(10);
    const a = Float64Array.from(input.a);
    const b = Float64Array.from(input.b);

    expect(matmul.run(input)).toBeUndefined();
    expect(input.a).toEqual(a);
    expect(input.b).toEqual(b);
  });

  it("está registrado con su nombre", () => {
    expect(matmul.name).toBe("matmul");
    expect(registry.get("matmul")).toBe(matmul);
  });
});
