import type { UserDto } from "@jellyfin/sdk/lib/generated-client/models";

type KidsPolicyUser = Pick<UserDto, "Policy"> | null | undefined;

/**
 * Whether the user is a kids profile: one the server admin gave a maximum
 * parental rating. The server already hides what is above it; the app adds
 * kids mode on top (no settings, no sign out, no Seerr, profiles left only
 * through a protected one). An administrator is never one, whatever their
 * rating: kids mode would lock them out of their own server's settings.
 */
export const isKidsProfile = (user: KidsPolicyUser): boolean => {
  const policy = user?.Policy;
  if (!policy || policy.IsAdministrator) return false;
  return (
    policy.MaxParentalRating !== null && policy.MaxParentalRating !== undefined
  );
};
