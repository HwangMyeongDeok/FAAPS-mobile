/** The session, CSRF and error rules of `src/lib/http.ts`. */
import type { AxiosRequestConfig } from "axios";

type Handler = (cfg: AxiosRequestConfig) => { status?: number; data?: unknown };

const mockClient = { get: jest.fn(), post: jest.fn(), request: jest.fn(), getUri: () => "http://test" };
jest.mock("axios", () => {
  const actual = jest.requireActual("axios");
  return { ...actual, __esModule: true, create: () => mockClient };
});

const load = () => require("@/lib/http") as typeof import("@/lib/http");
let mod: ReturnType<typeof load>;
let csrfCount = 0;

/** Fails the way axios does when the server answers with `status`. */
const httpFailure = (status: number, data?: unknown) =>
  Object.assign(new Error(`HTTP ${status}`), { isAxiosError: true, response: { status, data } });

const answer = (handler: Handler) =>
  mockClient.request.mockImplementation(async (cfg: AxiosRequestConfig) => {
    const { status = 200, data } = handler(cfg);
    if (status >= 400) throw httpFailure(status, data);
    return { status, data };
  });

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();
  csrfCount = 0;
  mockClient.get.mockImplementation(async () => ({
    data: { headerName: "X-XSRF-TOKEN", token: `csrf-${++csrfCount}` },
  }));
  mockClient.post.mockResolvedValue({ status: 200, data: {} });
  mod = load();
});

test("a write carries the CSRF token, a read does not", async () => {
  const seen: AxiosRequestConfig[] = [];
  answer((cfg) => (seen.push(cfg), { data: {} }));
  await mod.http.get("/api/a");
  await mod.http.post("/api/b", { x: 1 });
  expect(seen[0].headers).not.toHaveProperty("X-XSRF-TOKEN");
  expect(seen[1].headers).toMatchObject({ "X-XSRF-TOKEN": "csrf-1", "Content-Type": "application/json" });
});

test("a FormData body leaves Content-Type to the runtime", async () => {
  let headers: unknown;
  answer((cfg) => ((headers = cfg.headers), { data: {} }));
  await mod.http.post("/api/upload", new FormData(), { headers: { "Content-Type": "application/json" } });
  expect(headers).not.toHaveProperty("Content-Type");
});

test("200 with an empty body is null, 204 is undefined", async () => {
  answer((cfg) => (cfg.url === "/api/none" ? { status: 204, data: "" } : { data: "" }));
  await expect(mod.http.get("/api/empty")).resolves.toBeNull();
  await expect(mod.http.get("/api/none")).resolves.toBeUndefined();
});

test("401 refreshes once and replays the request", async () => {
  let calls = 0;
  answer(() => (++calls === 1 ? { status: 401 } : { data: "ok" }));
  await expect(mod.http.get("/api/student/profile")).resolves.toBe("ok");
  expect(mockClient.post).toHaveBeenCalledTimes(1);
  expect(mockClient.post.mock.calls[0][0]).toBe("/api/auth/refresh");
});

test("parallel 401s share one refresh, because the refresh token rotates", async () => {
  const done = new Set<string>();
  answer((cfg) => {
    if (done.has(cfg.url!)) return { data: cfg.url };
    done.add(cfg.url!);
    return { status: 401 };
  });
  await Promise.all([mod.http.get("/api/1"), mod.http.get("/api/2"), mod.http.get("/api/3")]);
  expect(mockClient.post).toHaveBeenCalledTimes(1);
});

test("a failed refresh ends the session once and keeps the 401", async () => {
  const expired = jest.fn();
  mod.onSessionExpired(expired);
  mockClient.post.mockRejectedValue(httpFailure(401));
  answer(() => ({ status: 401 }));
  await expect(mod.http.get("/api/student/profile")).rejects.toMatchObject({ status: 401 });
  expect(expired).toHaveBeenCalledTimes(1);
  expect(mockClient.request).toHaveBeenCalledTimes(1);
});

test("a 401 from /auth/me means signed out: no refresh", async () => {
  answer(() => ({ status: 401 }));
  await expect(mod.http.get("/api/auth/me")).rejects.toMatchObject({ status: 401 });
  expect(mockClient.post).not.toHaveBeenCalled();
});

test("a stale CSRF token is renewed, a business 403 is not retried", async () => {
  let calls = 0;
  answer(() => (++calls === 1 ? { status: 403 } : { data: "saved" }));
  await expect(mod.http.post("/api/x")).resolves.toBe("saved");
  expect(calls).toBe(2);

  calls = 0;
  answer(() => (++calls, { status: 403, data: { code: "ACCESS_DENIED", message: "No" } }));
  await expect(mod.http.post("/api/x")).rejects.toMatchObject({ status: 403, code: "ACCESS_DENIED", message: "No" });
  expect(calls).toBe(1);
});

test("no response is a network or timeout error with status 0", async () => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  mockClient.request.mockRejectedValueOnce(Object.assign(new Error("Network Error"), { isAxiosError: true, code: "ERR_NETWORK" }));
  await expect(mod.http.get("/api/x")).rejects.toMatchObject({ status: 0, kind: "network" });
  mockClient.request.mockRejectedValueOnce(Object.assign(new Error("timeout"), { isAxiosError: true, code: "ECONNABORTED" }));
  await expect(mod.http.get("/api/x")).rejects.toMatchObject({ status: 0, kind: "timeout" });
});
