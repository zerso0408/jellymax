import { FSKColors } from "@/constants/Colors";

/**
 * The FSK label colours for a German age rating as Jellyfin names it
 * ("FSK-12", "FSK 16", "DE-18"); null for any other rating, which keeps
 * its plain frame.
 */
export const fskColors = (
  rating?: string | null,
): { background: string; text: string } | null => {
  const age = rating?.trim().match(/^(?:FSK|DE)[\s-]*(\d+)$/i)?.[1];
  if (!age) return null;
  return FSKColors[age as keyof typeof FSKColors] ?? null;
};
