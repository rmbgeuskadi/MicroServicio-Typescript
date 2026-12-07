import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../src/api/app.js";

const app = buildApp();

app.get("/test/internal-error", async () => {
  throw new Error("detalle confidencial");
});

beforeAll(async () => {
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

describe("GET /health", () => {
  it("responde que el servicio está levantado", async () => {
    const response = await request(app.server).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "UP" });
  });
});

describe("errores internos", () => {
  it("no expone el mensaje original del error", async () => {
    const response = await request(app.server).get("/test/internal-error");

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: "Internal Server Error",
      message: "Internal Server Error",
    });
    expect(JSON.stringify(response.body)).not.toContain("detalle confidencial");
  });
});

describe("GET /api/v1/algorithms", () => {
  it("lista los algoritmos registrados", async () => {
    const response = await request(app.server).get("/api/v1/algorithms");

    expect(response.status).toBe(200);
    expect(response.body.algorithms).toContain("mergesort");
    expect(response.body.algorithms).toContain("fibonacci");
    expect(response.body.algorithms).toContain("matmul");
  });
});

describe("POST /api/v1/benchmark", () => {
  it("devuelve el resultado con el formato del contrato", async () => {
    const response = await request(app.server)
      .post("/api/v1/benchmark")
      .send({ algorithm: "mergesort", size: 1000 });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      language: "typescript",
      algorithm: "mergesort",
      size: 1000,
      timeMs: expect.any(Number),
      runs: 5,
    });
    expect(response.body.timeMs).toBeGreaterThanOrEqual(0);
  });

  it.each([1, 100])(
    "mide fibonacci con size %i sin cambiar el contrato",
    async (size) => {
      const response = await request(app.server)
        .post("/api/v1/benchmark")
        .send({ algorithm: "fibonacci", size });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        language: "typescript",
        algorithm: "fibonacci",
        size,
        timeMs: expect.any(Number),
        runs: 5,
      });
      expect(Number.isFinite(response.body.timeMs)).toBe(true);
      expect(response.body.timeMs).toBeGreaterThanOrEqual(0);
    },
  );

  it("mide matmul con el formato del contrato", async () => {
    const response = await request(app.server)
      .post("/api/v1/benchmark")
      .send({ algorithm: "matmul", size: 10 });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      language: "typescript",
      algorithm: "matmul",
      size: 10,
      timeMs: expect.any(Number),
      runs: 5,
    });
    expect(response.body.timeMs).toBeGreaterThanOrEqual(0);
  });

  it.each([0, -5, 1.5])(
    "devuelve 400 para fibonacci con size %s",
    async (size) => {
      const response = await request(app.server)
        .post("/api/v1/benchmark")
        .send({ algorithm: "fibonacci", size });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Bad Request");
      expect(response.body.message).toBe("Bad Request");
      expect(response.body.details).toContainEqual(
        expect.objectContaining({ path: "size" }),
      );
    },
  );

  it.each([
    ["cero", 0],
    ["negativo", -5],
    ["decimal", 1.5],
    ["texto", "1000"],
    ["null", null],
  ])("devuelve 400 si size es %s", async (_, size) => {
    const response = await request(app.server)
      .post("/api/v1/benchmark")
      .send({ algorithm: "mergesort", size });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Bad Request");
    expect(response.body.message).toBe("Bad Request");
    expect(response.body.details).toContainEqual(
      expect.objectContaining({ path: "size" }),
    );
  });

  it("devuelve 400 si falta size", async () => {
    const response = await request(app.server)
      .post("/api/v1/benchmark")
      .send({ algorithm: "mergesort" });

    expect(response.status).toBe(400);
    expect(response.body.details).toContainEqual(
      expect.objectContaining({ path: "size" }),
    );
  });

  it("devuelve 400 si el algoritmo no existe", async () => {
    const response = await request(app.server)
      .post("/api/v1/benchmark")
      .send({ algorithm: "bogosort", size: 10 });

    expect(response.status).toBe(400);
    expect(response.body.details).toContainEqual(
      expect.objectContaining({ path: "algorithm" }),
    );
  });

  it("devuelve un error JSON si el cuerpo no es JSON válido", async () => {
    const response = await request(app.server)
      .post("/api/v1/benchmark")
      .set("Content-Type", "application/json")
      .send("{no es json");

    expect(response.status).toBe(400);
    expect(response.type).toBe("application/json");
    expect(response.body.error).toBe("Bad Request");
    expect(response.body.message).toBe("Bad Request");
  });
});
