---
title: "Multiplicación de matrices"
---

# Multiplicación de matrices

## Resumen

`matmul` multiplica dos matrices cuadradas de `n × n` con el algoritmo clásico
de tres bucles anidados. Se incorpora al microservicio para comparar entre
lenguajes un algoritmo de coste cúbico, que crece mucho más deprisa que los de
ordenación y pone a prueba el acceso a memoria y la aritmética en coma flotante.

## Definición y comportamiento

Dadas dos matrices `A` y `B` de `n × n`, el resultado es la matriz `C = A × B`,
también de `n × n`, en la que cada elemento es el producto escalar de una fila
de `A` por una columna de `B`:

```text
C[i][j] = Σ A[i][k] · B[k][j]   para k = 0 .. n-1
```

Ejemplo con `n = 2`:

```text
[1 2]   [5 6]   [1·5 + 2·7   1·6 + 2·8]   [19 22]
[3 4] × [7 8] = [3·5 + 4·7   3·6 + 4·8] = [43 50]
```

Casos relevantes:

- Matriz `1 × 1`: el resultado es el producto de los dos únicos elementos.
- Multiplicar por la identidad, por cualquiera de los dos lados, devuelve la
  misma matriz.
- Multiplicar por la matriz nula devuelve la matriz nula.
- El producto de matrices no es conmutativo: en general `A × B ≠ B × A`.

## Contrato en este servicio

- **Nombre canónico:** `matmul` (el valor de `algorithm` en la API).
- **Significado de `size`:** el lado `n` de las matrices cuadradas. Con
  `size: 100` se multiplican dos matrices de `100 × 100`.
- **Entrada:** dos matrices `n × n` con valores aleatorios en `[0, 1)`, cada
  una en un `Float64Array` de `n · n` elementos guardado por filas: el elemento
  de la fila `i` y la columna `j` está en la posición `i · n + j`.
- **Resultado:** una matriz nueva `n × n`, también en un `Float64Array` por
  filas. Las matrices de entrada no se modifican.

La API solo admite tamaños enteros positivos. La generación de la entrada se
hace fuera del cronómetro; únicamente se mide la ejecución del algoritmo.

## Estrategia y variante implementada

Se usa el algoritmo clásico de tres bucles, en el orden `i-j-k`:

1. Se reserva la matriz resultado `C` de `n · n` elementos.
2. Para cada fila `i` de `A` y cada columna `j` de `B`:
   1. Se acumula en una variable local la suma de `A[i][k] · B[k][j]` para
      `k` de `0` a `n - 1`.
   2. Se guarda la suma en `C[i][j]`.

Las matrices se guardan en un único `Float64Array` por filas, no como array de
arrays, tal como pide el issue: es un bloque de memoria contiguo, sin un objeto
por fila, y comparable con las implementaciones de otros lenguajes.

No se usa la variante `i-k-j`, que recorre `B` por filas y aprovecha mejor la
caché, ni algoritmos subcúbicos como Strassen: serían variantes distintas para
comparar en otro issue.

## Complejidad

| Caso | Tiempo | Memoria adicional |
|-------|--------|-------------------|
| Mejor | O(n³) | O(n²) |
| Medio | O(n³) | O(n²) |
| Peor | O(n³) | O(n²) |

- **Tiempo:** los tres bucles anidados recorren `n` valores cada uno, así que
  se hacen exactamente `n³` multiplicaciones y `n³` sumas. El número de
  operaciones no depende de los valores de las matrices, por lo que no hay
  distinción entre mejor, medio y peor caso.
- **Memoria adicional:** la matriz resultado ocupa `n²` valores de 8 bytes. Las
  matrices de entrada las crea `generateInput` fuera del cronómetro y no
  cuentan como memoria adicional del algoritmo. Aparte del resultado solo se
  usan variables escalares.

## Correctitud y propiedades

Para cada par `(i, j)`, el bucle interno suma `A[i][k] · B[k][j]` para todos
los `k` de `0` a `n - 1`, que es exactamente la definición de `C[i][j]`. Como
los bucles externos recorren todos los pares `(i, j)`, se calculan todos los
elementos de `C`.

Propiedades:

- **No modifica la entrada:** solo lee `A` y `B` y escribe en una matriz nueva.
- **Determinista:** para unas mismas matrices produce siempre el mismo
  resultado, porque el orden de las sumas es fijo.
- **Coma flotante:** los valores son `number` de doble precisión, así que
  puede haber errores de redondeo frente al resultado matemático exacto. Con
  enteros pequeños, como en los tests calculados a mano, el resultado es exacto.

## Implementación en este servicio

- **Código:** [`src/algorithms/matmul.ts`](../src/algorithms/matmul.ts).
- **Registro:** `src/algorithms/registry.ts`.
- **Decisiones relevantes:**
  - El adaptador implementa `Algorithm<MatmulInput>`, donde `MatmulInput`
    agrupa `n` y las dos matrices. Hace falta `n` porque un `Float64Array`
    plano no sabe cuántas filas tiene.
  - La función `multiply(a, b, n)` se exporta aparte para poder probarla con
    matrices escritas a mano, igual que `mergeSort` en `mergesort.ts`.
  - `multiply` lanza un `RangeError` si alguna de las matrices no tiene
    exactamente `n · n` elementos, en lugar de devolver `NaN` sin avisar.
  - La matriz resultado se reserva dentro de `run`, porque el issue fija la
    complejidad espacial en O(n²) para la matriz resultado: reservarla forma
    parte del algoritmo.
  - El resultado se guarda en un objeto privado del módulo (`resultSink`), como
    en `fibonacci.ts`, para que el cálculo se consuma y V8 no pueda descartarlo
    por no usarse.
  - Los valores aleatorios de la entrada se generan con `Math.random()` dentro
    de `generateInput`. No se usa `randomInt32Array`, que es el generador común
    de los algoritmos de ordenación.

No requiere modificaciones en el motor de benchmarking ni en los controladores
HTTP.

## Tests

Los tests están en [`tests/unit/matmul.test.ts`](../tests/unit/matmul.test.ts)
y cubren:

- Matriz `1 × 1`.
- Multiplicación por la identidad, por la izquierda y por la derecha.
- Una `2 × 2` y una `3 × 3` con el resultado calculado a mano.
- Multiplicación por la matriz nula.
- Error si alguna matriz no tiene `n · n` elementos.
- Matrices aleatorias de `30 × 30` comparadas con una implementación de
  referencia independiente, que usa arrays de arrays en lugar de índices
  planos.
- La forma de la entrada generada: dos `Float64Array` de `n · n` elementos con
  valores en `[0, 1)`.
- El adaptador `run`: devuelve `void` y no modifica las matrices de entrada.
- El registro con el nombre canónico.
- Un test de integración en
  [`tests/integration/api.test.ts`](../tests/integration/api.test.ts) que
  ejecuta el benchmark de `matmul` a través de la API.

```bash
npm test -- tests/unit/matmul.test.ts
```

## Benchmark

Para ejecutar el benchmark, arrancar el servicio:

```bash
npm run dev
```

Y medir varios tamaños crecientes:

```bash
curl -X POST http://localhost:3000/api/v1/benchmark \
  -H "Content-Type: application/json" \
  -d '{"algorithm":"matmul","size":100}'

curl -X POST http://localhost:3000/api/v1/benchmark \
  -H "Content-Type: application/json" \
  -d '{"algorithm":"matmul","size":200}'

curl -X POST http://localhost:3000/api/v1/benchmark \
  -H "Content-Type: application/json" \
  -d '{"algorithm":"matmul","size":400}'
```

Resultados de una sesión de pruebas local (mediana de cinco ejecuciones por
tamaño):

| Tamaño (`size`) | Tiempo (`timeMs`) | Factor respecto al anterior |
|---|---|---|
| 100 | 1.78 ms | — |
| 200 | 13.26 ms | ×7.45 |
| 400 | 104.39 ms | ×7.87 |

Al duplicar `size` se hacen 2³ = 8 veces más operaciones, así que el tiempo
debería multiplicarse por unas 8 veces, coherente con O(n³). Con tamaños
pequeños pesan más los costes fijos y el factor observado queda algo por debajo.
Los tiempos dependen del hardware y del entorno; son orientativos y no una
garantía.

Conviene usar tamaños moderados. Cada matriz ocupa `8 · n²` bytes (unos 200 MB
con `n = 5000`) y el tiempo crece con el cubo de `n`. Además, el servicio hace
una ejecución de calentamiento y cinco medidas, cada una con matrices nuevas.
La API no fija un `size` máximo: con tamaños muy grandes la petición puede
tardar mucho o agotar la memoria del worker.

## Fuentes y referencias

- [Issue #16 — Multiplicación de matrices](https://github.com/alexcarrionn/MicroServicio-Typescript/issues/16).
