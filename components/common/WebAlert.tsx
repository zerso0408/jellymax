import { useEffect, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import {
  type AlertButton,
  type AlertOptions,
  Modal,
  Pressable,
  View,
} from "react-native";
import { Text } from "@/components/common/Text";
import { Colors, SheetColors } from "@/constants/Colors";

/**
 * Alert.alert for the browser. react-native-web's does nothing, so every
 * question the app asks (remove this server? log out?) went unanswered there.
 * `utils/webAlert.ts` points Alert.alert here; `WebAlertHost` draws the dialog.
 */

export type WebAlert = {
  title: string;
  message?: string;
  buttons: AlertButton[];
  options?: AlertOptions;
};

// One dialog at a time; the next waits, as the phones show them in turn.
const queue: WebAlert[] = [];
const listeners = new Set<() => void>();
const changed = () => {
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const showWebAlert = (
  title: string,
  message?: string,
  buttons?: AlertButton[],
  options?: AlertOptions,
) => {
  queue.push({
    title,
    message,
    // With none, the phones show a lone OK.
    buttons: buttons?.length ? buttons : [{ text: "OK" }],
    options,
  });
  changed();
};

/** For specs: drop every dialog. */
export const resetWebAlertsForTests = () => {
  queue.length = 0;
  changed();
};

const answer = (button?: AlertButton) => {
  queue.shift();
  changed();
  button?.onPress?.();
};

/** What Esc or a click beside the dialog does: its cancel button, if it has one. */
const dismiss = (alert: WebAlert) => {
  const cancel = alert.buttons.find((button) => button.style === "cancel");
  if (cancel) {
    answer(cancel);
    return;
  }
  if (alert.options?.cancelable) {
    queue.shift();
    changed();
    alert.options.onDismiss?.();
  }
};

/**
 * The button Enter presses: the one marked preferred, else the last that
 * neither cancels nor destroys. None for a dialog of only those: a key held
 * down must not delete anything.
 */
export const preferredButton = (buttons: AlertButton[]) =>
  buttons.find((button) => button.isPreferred) ??
  buttons.findLast(
    (button) => button.style !== "cancel" && button.style !== "destructive",
  );

export const WebAlertHost = () => {
  const alert = useSyncExternalStore(subscribe, () => queue[0]);
  if (!alert) return null;
  return <Dialog alert={alert} />;
};

const Dialog = ({ alert }: { alert: WebAlert }) => {
  const { t } = useTranslation();
  const preferred = preferredButton(alert.buttons);

  // Enter takes the preferred button, as a desktop dialog's default.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || !preferred) return;
      event.preventDefault();
      answer(preferred);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [preferred]);

  return (
    <Modal transparent visible onRequestClose={() => dismiss(alert)}>
      <Pressable
        accessibilityLabel={t("common.close")}
        onPress={() => dismiss(alert)}
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          backgroundColor: "rgba(0, 0, 0, 0.55)",
        }}
      />
      <View
        pointerEvents='box-none'
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <View
          accessibilityRole='alert'
          style={{
            width: "100%",
            maxWidth: 400,
            backgroundColor: SheetColors.group,
            borderColor: SheetColors.separator,
            borderWidth: 1,
            borderRadius: 14,
            padding: 20,
            boxShadow: "0 16px 40px rgba(0, 0, 0, 0.5)",
          }}
        >
          <Text className='text-lg font-semibold'>{alert.title}</Text>
          {alert.message ? (
            <Text className='text-neutral-300 mt-2'>{alert.message}</Text>
          ) : null}
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "flex-end",
              gap: 8,
              marginTop: 20,
            }}
          >
            {alert.buttons.map((button, index) => {
              const primary = button === preferred;
              const background =
                button.style === "destructive"
                  ? Colors.live
                  : primary
                    ? Colors.primary
                    : SheetColors.separator;
              return (
                <Pressable
                  // Buttons never move while a dialog is open.
                  key={`${index}-${button.text}`}
                  accessibilityRole='button'
                  onPress={() => answer(button)}
                  // react-native-web adds `hovered` to the state; its type
                  // comes only with expo-env.d.ts, which a fresh checkout
                  // lacks until Expo first runs.
                  style={(state) => ({
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    borderRadius: 8,
                    backgroundColor: background,
                    opacity: (state as { hovered?: boolean }).hovered
                      ? 0.85
                      : 1,
                  })}
                >
                  <Text className='font-medium'>{button.text ?? "OK"}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
};
