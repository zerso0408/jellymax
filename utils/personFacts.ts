import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";

export type PersonFacts = {
  born?: Date;
  died?: Date;
  /** Whole years, to the day of death for someone who died. */
  age?: number;
  birthplace?: string;
};

const parse = (value: string | null | undefined): Date | undefined => {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

/** Whole years from one day to another, counted in UTC as Jellyfin stores them. */
export const yearsBetween = (from: Date, to: Date): number => {
  let years = to.getUTCFullYear() - from.getUTCFullYear();
  const beforeBirthday =
    to.getUTCMonth() < from.getUTCMonth() ||
    (to.getUTCMonth() === from.getUTCMonth() &&
      to.getUTCDate() < from.getUTCDate());
  if (beforeBirthday) years -= 1;
  return years;
};

/**
 * What a person's page says under the name. Jellyfin keeps a person's birth
 * in PremiereDate, a death in EndDate and the birthplace as the first of
 * ProductionLocations, each only when its metadata provider had it.
 */
export const personFacts = (
  person: Pick<BaseItemDto, "PremiereDate" | "EndDate" | "ProductionLocations">,
  now: Date = new Date(),
): PersonFacts => {
  const born = parse(person.PremiereDate);
  const died = parse(person.EndDate);
  const age = born ? yearsBetween(born, died ?? now) : undefined;
  const birthplace = person.ProductionLocations?.find(Boolean) ?? undefined;
  return {
    born,
    died,
    age: age !== undefined && age >= 0 ? age : undefined,
    birthplace,
  };
};
