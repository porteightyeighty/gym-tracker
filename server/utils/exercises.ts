import { eq, isNull, or } from "drizzle-orm";

/** Shared exercises (no owner) plus the user's own custom ones. */
export function visibleExercise(userId: string) {
  return or(isNull(exercises.userId), eq(exercises.userId, userId));
}
