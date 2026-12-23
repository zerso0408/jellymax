/** @jest-environment node */
import http, { type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { devProxy } from "./devProxy";

const servers: Server[] = [];
const listen = async (listener: RequestListener) => {
  const server = http.createServer(listener);
  servers.push(server);
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  return `127.0.0.1:${(server.address() as AddressInfo).port}`;
};

const ask = (
  host: string,
  path: string,
  headers: http.OutgoingHttpHeaders = {},
  body = "",
) =>
  new Promise<{
    status?: number;
    headers: http.IncomingHttpHeaders;
    body: string;
  }>((resolve, reject) => {
    const request = http.request(
      `http://${host}${path}`,
      {
        method: body ? "POST" : "GET",
        agent: false,
        headers: { "sec-fetch-site": "same-origin", ...headers },
      },
      (answer) => {
        let text = "";
        answer.on("data", (chunk) => {
          text += chunk;
        });
        answer.on("end", () =>
          resolve({
            status: answer.statusCode,
            headers: answer.headers,
            body: text,
          }),
        );
      },
    );
    request.on("error", reject);
    request.end(body);
  });

const startProxy = () => {
  const handler = devProxy((_req, res) => res.end("metro"));
  return listen((req, res) => handler(req, res, () => {}));
};

afterEach(async () => {
  await Promise.all(
    servers
      .splice(0)
      .map((server) => new Promise((resolve) => server.close(resolve))),
  );
});

test("passes a request on with its body and headers, without the page's own", async () => {
  let seen: http.IncomingHttpHeaders = {};
  const seerr = await listen((req, res) => {
    seen = req.headers;
    req.on("data", (chunk) => res.write(`${req.method} ${req.url} ${chunk}`));
    req.on("end", () => res.end());
  });
  const proxy = await startProxy();

  const answer = await ask(
    proxy,
    `/_dev-proxy/http/${seerr}/api/v1/auth?a=1`,
    { "x-api-key": "test-key", origin: "http://localhost:1420" },
    "secret",
  );

  expect(answer).toMatchObject({
    status: 200,
    body: "POST /api/v1/auth?a=1 secret",
  });
  expect(seen).toMatchObject({ host: seerr, "x-api-key": "test-key" });
  expect(seen.origin).toBeUndefined();
});

test("keeps a server's session, and no other cookie of localhost", async () => {
  let cookie: string | undefined;
  const seerr = await listen((req, res) => {
    cookie = req.headers.cookie;
    res.setHeader("Set-Cookie", "connect.sid=abc; Path=/; HttpOnly");
    res.end();
  });
  const proxy = await startProxy();
  const path = `/_dev-proxy/http/${seerr}`;

  const { headers } = await ask(proxy, `${path}/login`);
  expect(headers["set-cookie"]).toEqual([
    `devproxy.connect.sid=abc; HttpOnly; Path=${path}`,
  ]);

  await ask(proxy, `${path}/me`, {
    cookie: "other=1; devproxy.connect.sid=abc",
  });
  expect(cookie).toBe("connect.sid=abc");
});

test("a redirect stays on the proxy", async () => {
  const seerr = await listen((_req, res) => {
    res.writeHead(302, { Location: "/setup" });
    res.end();
  });
  const { headers } = await ask(
    await startProxy(),
    `/_dev-proxy/http/${seerr}/`,
  );
  expect(headers.location).toBe(`/_dev-proxy/http/${seerr}/setup`);
});

test("refuses any page but the dev server's own", async () => {
  const reached = jest.fn();
  const seerr = await listen((_req, res) => {
    reached();
    res.end();
  });
  const proxy = await startProxy();
  for (const site of ["cross-site", "same-site", "none", ""]) {
    const answer = await ask(proxy, `/_dev-proxy/http/${seerr}/`, {
      "sec-fetch-site": site,
    });
    expect(answer.status).toBe(403);
  }
  expect(reached).not.toHaveBeenCalled();
});

test("answers for a server that is not there, and leaves the rest to Metro", async () => {
  const gone = await listen(() => {});
  await new Promise((resolve) => servers.pop()?.close(resolve));
  const proxy = await startProxy();

  expect((await ask(proxy, `/_dev-proxy/http/${gone}/`)).status).toBe(502);
  expect((await ask(proxy, "/_dev-proxy/ftp/x/")).status).toBe(400);
  expect((await ask(proxy, "/index.bundle")).body).toBe("metro");
});
