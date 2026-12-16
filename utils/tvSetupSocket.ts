import dgram from "react-native-udp";
import {
  TV_SETUP_ANSWER_TIMEOUT_MS,
  TV_SETUP_RESEND_INTERVAL_MS,
} from "@/constants/QuickConnect";
import {
  encodeTVSetupAnswer,
  encodeTVSetupRequest,
  parseTVSetupAnswer,
  parseTVSetupRequest,
  type TVSetupAnswer,
  type TVSetupRequest,
  type TVSetupTarget,
} from "@/utils/tvSetupPairing";

type Sender = { address: string; port: number };

const text = (message: unknown) =>
  typeof message === "string"
    ? message
    : new TextDecoder().decode(message as Uint8Array);

export type TVSetupListener = {
  port: number;
  /** Answers the phone that sent the accepted request. */
  answer: (answer: Omit<TVSetupAnswer, "key">) => void;
  close: () => void;
};

/**
 * The TV's side: waits on a free port for the phone's request with this key.
 * Only the first request counts; the phone sends it again until it hears back,
 * and a repeat from the same phone gets the answer again once there is one.
 */
export const listenForTVSetup = (
  key: string,
  onRequest: (request: TVSetupRequest) => void,
): Promise<TVSetupListener> =>
  new Promise((resolve, reject) => {
    const socket = dgram.createSocket({ type: "udp4" });
    let phone: Sender | null = null;
    let answered: string | null = null;
    let closed = false;

    const send = (payload: string, to: Sender) => {
      if (closed) return;
      socket.send(payload, undefined, undefined, to.port, to.address, () => {});
    };

    socket.on("error", (error: Error) => {
      if (!phone) reject(error);
    });
    socket.on("message", (message: unknown, sender: Sender) => {
      const request = parseTVSetupRequest(text(message), key);
      if (!request) return;
      if (phone) {
        if (
          answered &&
          sender.address === phone.address &&
          sender.port === phone.port
        ) {
          send(answered, phone);
        }
        return;
      }
      phone = { address: sender.address, port: sender.port };
      onRequest(request);
    });
    socket.bind(0, () => {
      resolve({
        port: socket.address().port,
        answer: (answer) => {
          if (!phone) return;
          answered = encodeTVSetupAnswer({ key, ...answer } as TVSetupAnswer);
          send(answered, phone);
        },
        close: () => {
          if (closed) return;
          closed = true;
          socket.close();
        },
      });
    });
  });

/**
 * The phone's side: sends the server address to the TV in the QR code until
 * the TV answers, and resolves with the answer. Rejects after
 * TV_SETUP_ANSWER_TIMEOUT_MS, or when the signal aborts.
 */
export const sendTVSetup = (
  target: TVSetupTarget,
  serverUrl: string,
  signal?: AbortSignal,
): Promise<TVSetupAnswer> =>
  new Promise((resolve, reject) => {
    const socket = dgram.createSocket({ type: "udp4" });
    const payload = encodeTVSetupRequest({ key: target.key, serverUrl });
    let resend: ReturnType<typeof setInterval> | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let settled = false;

    const finish = (error: Error | null, answer?: TVSetupAnswer) => {
      if (settled) return;
      settled = true;
      clearInterval(resend);
      clearTimeout(timeout);
      signal?.removeEventListener("abort", onAbort);
      socket.close();
      if (error) reject(error);
      else resolve(answer as TVSetupAnswer);
    };
    const onAbort = () => finish(new Error("aborted"));
    if (signal?.aborted) {
      reject(new Error("aborted"));
      return;
    }
    signal?.addEventListener("abort", onAbort);

    const send = () =>
      socket.send(
        payload,
        undefined,
        undefined,
        target.port,
        target.host,
        () => {},
      );

    socket.on("error", (error: Error) => finish(error));
    socket.on("message", (message: unknown, sender: Sender) => {
      // Only the TV in the QR code may answer.
      if (sender.address !== target.host || sender.port !== target.port) return;
      const answer = parseTVSetupAnswer(text(message), target.key);
      if (answer) finish(null, answer);
    });
    socket.bind(0, () => {
      send();
      resend = setInterval(send, TV_SETUP_RESEND_INTERVAL_MS);
      timeout = setTimeout(
        () => finish(new Error("timeout")),
        TV_SETUP_ANSWER_TIMEOUT_MS,
      );
    });
  });
