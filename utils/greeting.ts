export type DayPart = "morning" | "afternoon" | "evening" | "night";

/** The part of the day an hour, 0 to 23 on the device's clock, falls in. */
export const dayPart = (hour: number): DayPart => {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";
  if (hour >= 18 && hour < 23) return "evening";
  return "night";
};
