import NetInfo from "@react-native-community/netinfo";
import * as Crypto from "expo-crypto";
import { useCallback, useEffect, useRef, useState } from "react";
import { writeErrorLog } from "@/utils/log";
import {
  parseTVSetupLink,
  type TVSetupAnswer,
  type TVSetupRequest,
  tvSetupKey,
  tvSetupLink,
} from "@/utils/tvSetupPairing";
import { listenForTVSetup, type TVSetupListener } from "@/utils/tvSetupSocket";

/**
 * The TV's half of setting it up from the phone: while enabled, listens on the
 * home network and returns the link its QR code shows. No link without an
 * address on a private network, as on a TV that is only on a cable to the
 * internet, and the QR code stays off then.
 *
 * `renew` starts over with a new key, after a request was taken: the listener
 * takes one phone only.
 */
export const useTVSetupListener = (
  enabled: boolean,
  onRequest: (request: TVSetupRequest) => void,
) => {
  const [link, setLink] = useState<string | null>(null);
  const [generation, setGeneration] = useState(0);
  const listenerRef = useRef<TVSetupListener | null>(null);
  const onRequestRef = useRef(onRequest);
  onRequestRef.current = onRequest;

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let listener: TVSetupListener | undefined;
    void (async () => {
      try {
        const state = await NetInfo.fetch();
        const details = state.details as { ipAddress?: string | null } | null;
        const host = details?.ipAddress;
        if (!host || cancelled) return;
        const key = tvSetupKey(Crypto.getRandomBytes(16));
        listener = await listenForTVSetup(key, (request) =>
          onRequestRef.current(request),
        );
        if (cancelled) {
          listener.close();
          return;
        }
        const candidate = tvSetupLink({ host, port: listener.port, key });
        listenerRef.current = listener;
        // The phone reads the link back with the same rules.
        setLink(parseTVSetupLink(candidate) ? candidate : null);
      } catch (error) {
        writeErrorLog(
          `TV setup listener failed: ${error instanceof Error ? error.message : error}`,
        );
      }
    })();
    return () => {
      cancelled = true;
      listener?.close();
      listenerRef.current = null;
      setLink(null);
    };
  }, [enabled, generation]);

  const answer = useCallback(
    (reply: Omit<TVSetupAnswer, "key">) => listenerRef.current?.answer(reply),
    [],
  );
  const renew = useCallback(() => setGeneration((value) => value + 1), []);

  return { link, answer, renew };
};
