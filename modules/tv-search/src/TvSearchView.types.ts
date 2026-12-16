import type { ViewProps } from "react-native";

export interface TvSearchTextChangeEvent {
  nativeEvent: { text: string };
}

export interface TvSearchViewProps extends ViewProps {
  /** Placeholder shown in the native search bar. */
  placeholder?: string;
  /**
   * Puts a text in the field, as JSON `{"id": n, "text": "..."}`: each new id applies once, so
   * the same text can be put twice. Use `tvSearchTextRequest`.
   */
  textRequest?: string;
  /** Fired as the user types in the native search bar. */
  onChangeText?: (event: TvSearchTextChangeEvent) => void;
}

/** The `textRequest` that puts `text` in the field, the `id`-th time. */
export const tvSearchTextRequest = (id: number, text: string): string =>
  JSON.stringify({ id, text });
