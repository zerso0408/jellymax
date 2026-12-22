import http, { type IncomingMessage, type ServerResponse } from "node:http";
import https from "node:https";
import { DEV_PROXY_PREFIX } from "../constants/DevProxy";

type Middleware = (
  req: IncomingMessage,
  res: ServerResponse,
  next: (error?: unknown) => void,
) => void;

// Every dev server on localhost shares one cookie jar. The name tells the ones
// an answer set here from the rest, which are nobody else's business.
const COOKIE_PREFIX = "devproxy.";

// Between two machines only, or about the page rather than the request.
const DROPPED_REQUEST_HEADERS =
  /^(host|connection|keep-alive|upgrade|te|trailer|transfer-encoding|origin|referer|cookie|sec-.*)$/;
const DROPPED_RESPONSE_HEADERS =
  /^(connection|keep-alive|transfer-encoding|set-cookie|location)$/;

const LOOPBACK = /^(127\.|::1$|::ffff:127\.)/;

const proxied = (url: URL) =>
  `${DEV_PROXY_PREFIX}/${url.protocol.slice(0, -1)}/${url.host}`;

const targetOf = (requestUrl: string): URL | null => {
  const match = /^\/(https?)\/([^/?#@]+)(.*)$/.exec(
    requestUrl.slice(DEV_PROXY_PREFIX.length),
  );
  if (!match) return null;
  try {
    return new URL(`${match[1]}://${match[2]}${match[3]}`);
  } catch {
    return null;
  }
};

/** Keeps a server's cookie apart from another's, by name and by path. */
const localCookie = (cookie: string, target: URL) => {
  const [pair, ...attributes] = cookie.split(/;\s*/);
  const kept = attributes.filter((a) => !/^(domain|path)=/i.test(a));
  return [`${COOKIE_PREFIX}${pair}`, ...kept, `Path=${proxied(target)}`].join(
    "; ",
  );
};

const upstreamCookies = (cookie = "") =>
  cookie
    .split(/;\s*/)
    .filter((pair) => pair.startsWith(COOKIE_PREFIX))
    .map((pair) => pair.slice(COOKIE_PREFIX.length))
    .join("; ");

/**
 * Lets the app in a browser tab reach the servers that answer no web page
 * (CORS), Seerr and Streamystats, while it runs from the dev server. Only the
 * dev server's own page on this machine is served: the dev server listens on
 * the whole network, and this would be an open proxy into it. The browser sets
 * Sec-Fetch-Site itself, and sends none from a page that is not trustworthy.
 */
export const devProxy =
  (next: Middleware): Middleware =>
  (req, res, done) => {
    if (!req.url?.startsWith(`${DEV_PROXY_PREFIX}/`))
      return next(req, res, done);

    const refuse = (status: number, message: string) => {
      res.writeHead(status, { "Content-Type": "text/plain" });
      res.end(message);
    };
    if (
      !LOOPBACK.test(req.socket.remoteAddress ?? "") ||
      req.headers["sec-fetch-site"] !== "same-origin"
    )
      return refuse(403, "Only the dev server's own page may use this proxy.");
    const target = targetOf(req.url);
    if (!target) return refuse(400, "No server in the address.");

    const headers = Object.fromEntries(
      Object.entries(req.headers).filter(
        ([name]) => !DROPPED_REQUEST_HEADERS.test(name),
      ),
    );
    const cookies = upstreamCookies(req.headers.cookie);
    if (cookies) headers.cookie = cookies;

    const upstream = (target.protocol === "https:" ? https : http).request(
      target,
      { method: req.method, headers },
      (answer) => {
        const answered: http.OutgoingHttpHeaders = Object.fromEntries(
          Object.entries(answer.headers).filter(
            ([name]) => !DROPPED_RESPONSE_HEADERS.test(name),
          ),
        );
        const setCookie = answer.headers["set-cookie"];
        if (setCookie)
          answered["set-cookie"] = setCookie.map((c) => localCookie(c, target));
        if (answer.headers.location) {
          const to = new URL(answer.headers.location, target);
          answered.location = `${proxied(to)}${to.pathname}${to.search}`;
        }
        res.writeHead(answer.statusCode ?? 502, answered);
        answer.on("error", () => res.destroy());
        answer.pipe(res);
      },
    );
    upstream.on("error", (error) => {
      if (res.headersSent) res.destroy();
      else refuse(502, error.message);
    });
    // A request the page gave up on.
    res.on("close", () => upstream.destroy());
    req.pipe(upstream);
  };
