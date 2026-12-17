import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { Directory, File, Paths } from "expo-file-system";
import type * as MailComposerType from "expo-mail-composer";
import type * as SharingType from "expo-sharing";
import { Platform } from "react-native";
import { BOOK_CACHE_DIR } from "@/constants/Books";
import {
  bookExtension,
  bookMimeType,
  kindleAcceptsExtension,
} from "@/utils/books/format";

/**
 * Handing a book to another app: the share sheet, and "Send to Kindle",
 * which is an e-mail with the book attached to the reader's Kindle address.
 * Neither module is linked on TV, which reads no books.
 */

const loadMailComposer = (): typeof MailComposerType | null =>
  Platform.isTV
    ? null
    : (require("expo-mail-composer") as typeof MailComposerType);

const loadSharing = (): typeof SharingType | null =>
  Platform.isTV ? null : (require("expo-sharing") as typeof SharingType);

/** A loose check that catches typos, not a validator: the mail app is. */
export const isPlausibleEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

/**
 * A file name the book can travel under. Amazon titles a document after
 * its file name, so the book's name, not its id.
 */
export const shareFileName = (item: BaseItemDto, extension: string) => {
  const base =
    (item.Name ?? "book")
      .normalize("NFC")
      // Path separators, what mail apps and file systems refuse, and
      // control characters.
      .replace(/[\\/:*?"<>|]/g, " ")
      .replace(/\p{Cc}/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120) || "book";
  return `${base}.${extension}`;
};

/** A copy of the file under the book's name, for an attachment or a share. */
const namedCopy = async (item: BaseItemDto, file: File): Promise<File> => {
  const extension = bookExtension(item) ?? file.extension.replace(".", "");
  const dir = new Directory(
    Paths.cache,
    BOOK_CACHE_DIR,
    "share",
    item.Id ?? "",
  );
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const copy = new File(dir, shareFileName(item, extension));
  if (copy.exists) copy.delete();
  await file.copy(copy);
  return copy;
};

export type SendToKindleResult =
  | "sent"
  | "cancelled"
  | "unsupported-format"
  | "no-address"
  | "no-mail-app";

/** Whether the book can go to a Kindle by e-mail at all. */
export const canSendToKindle = (item: BaseItemDto) =>
  kindleAcceptsExtension(bookExtension(item));

/**
 * Opens the mail composer with the book attached and the Kindle address
 * filled in. The reader sends it from their own account, which Amazon must
 * know as an approved sender; nothing leaves the device without them.
 */
export const sendToKindle = async ({
  item,
  file,
  address,
  subject,
}: {
  item: BaseItemDto;
  file: File;
  address: string;
  subject: string;
}): Promise<SendToKindleResult> => {
  if (!canSendToKindle(item)) return "unsupported-format";
  if (!isPlausibleEmail(address)) return "no-address";
  const MailComposer = loadMailComposer();
  if (!MailComposer || !(await MailComposer.isAvailableAsync())) {
    return "no-mail-app";
  }
  const attachment = await namedCopy(item, file);
  const result = await MailComposer.composeAsync({
    recipients: [address.trim()],
    subject,
    body: "",
    attachments: [attachment.uri],
  });
  // Android reports no outcome: the intent left the app, which is "sent" as
  // far as the app can tell.
  return result.status === "cancelled" ? "cancelled" : "sent";
};

/** Opens the share sheet with the book, for another reader app or a Kindle app. */
export const shareBookFile = async (item: BaseItemDto, file: File) => {
  const Sharing = loadSharing();
  if (!Sharing || !(await Sharing.isAvailableAsync())) return false;
  const copy = await namedCopy(item, file);
  await Sharing.shareAsync(copy.uri, {
    mimeType: bookMimeType(bookExtension(item)),
    dialogTitle: item.Name ?? undefined,
  });
  return true;
};
