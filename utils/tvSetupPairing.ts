/**
 * Setting a TV up from the phone. Before the TV knows a server it shows a QR
 * code with its own address on the home network and a one-time key; the phone
 * sends it the server address there, the TV connects, asks the server for a
 * Quick Connect code and answers with it, and the phone approves that code
 * with its own session. Neither side sends a password or a token: the address
 * is no secret, and the code only works once a signed-in phone approves it.
 *
 * The key keeps anyone else on the network from pointing the TV at a server of
 * theirs: only who reads the TV's screen has it.
 */

/** The QR code's link. Opened by the phone's camera, it starts the app on the pairing screen. */
const SETUP_LINK = /^(?:jellymax:\/\/|\/)tv-setup\?(.*)$/i;
const KEY_PATTERN = /^[0-9a-f]{32}$/;
const MESSAGE_TYPE = "jellymax-tv-setup";

export type TVSetupTarget = { host: string; port: number; key: string };

export type TVSetupError = "unreachable" | "quick-connect-off";

/** What the phone sends the TV. */
export type TVSetupRequest = { key: string; serverUrl: string };

/** What the TV answers. */
export type TVSetupAnswer =
  | { key: string; code: string }
  | { key: string; error: TVSetupError };

export const tvSetupLink = ({ host, port, key }: TVSetupTarget) =>
  `jellymax://tv-setup?host=${encodeURIComponent(host)}&port=${port}&key=${key}`;

const isPort = (port: number) =>
  Number.isInteger(port) && port > 0 && port < 65536;

/** An IPv4 address of a private network: the QR code never sends the phone anywhere else. */
const isLocalIPv4 = (host: string) => {
  const parts = host.split(".");
  if (parts.length !== 4) return false;
  const bytes = parts.map((part) => (/^\d{1,3}$/.test(part) ? +part : -1));
  if (bytes.some((byte) => byte < 0 || byte > 255)) return false;
  const [a, b] = bytes;
  return (
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254)
  );
};

/** Reads the TV's setup QR code, or returns null for anything else. */
export const parseTVSetupLink = (data: string): TVSetupTarget | null => {
  const match = SETUP_LINK.exec(data.trim());
  if (!match) return null;
  const params = new Map(
    match[1].split("&").map((pair) => {
      const [name, value = ""] = pair.split("=");
      let decoded = "";
      try {
        decoded = decodeURIComponent(value);
      } catch {
        // Left empty: a malformed escape reads as a missing value.
      }
      return [name, decoded] as const;
    }),
  );
  const host = params.get("host") ?? "";
  const port = Number(params.get("port"));
  const key = (params.get("key") ?? "").toLowerCase();
  if (!isLocalIPv4(host) || !isPort(port) || !KEY_PATTERN.test(key)) {
    return null;
  }
  return { host, port, key };
};

/** A new key, from 16 random bytes. */
export const tvSetupKey = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

const parse = (data: string): Record<string, unknown> | null => {
  try {
    const parsed = JSON.parse(data);
    return parsed && typeof parsed === "object" && parsed.t === MESSAGE_TYPE
      ? parsed
      : null;
  } catch {
    return null;
  }
};

export const encodeTVSetupRequest = ({ key, serverUrl }: TVSetupRequest) =>
  JSON.stringify({ t: MESSAGE_TYPE, key, server: serverUrl });

/** Reads a request on the TV; null for anything else, a request with another key among it. */
export const parseTVSetupRequest = (
  data: string,
  key: string,
): TVSetupRequest | null => {
  const message = parse(data);
  if (!message || message.key !== key) return null;
  const server = message.server;
  if (typeof server !== "string" || !/^https?:\/\/\S+$/i.test(server)) {
    return null;
  }
  return { key, serverUrl: server };
};

export const encodeTVSetupAnswer = (answer: TVSetupAnswer) =>
  JSON.stringify({ t: MESSAGE_TYPE, ...answer });

const ERRORS: readonly TVSetupError[] = ["unreachable", "quick-connect-off"];

/** Reads the TV's answer on the phone; null for anything else. */
export const parseTVSetupAnswer = (
  data: string,
  key: string,
): TVSetupAnswer | null => {
  const message = parse(data);
  if (!message || message.key !== key) return null;
  if (typeof message.code === "string" && message.code.trim()) {
    return { key, code: message.code.replace(/\s/g, "") };
  }
  if (ERRORS.includes(message.error as TVSetupError)) {
    return { key, error: message.error as TVSetupError };
  }
  return null;
};
