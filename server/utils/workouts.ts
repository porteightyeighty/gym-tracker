import { and, desc, eq, isNull } from "drizzle-orm";

export async function findActiveWorkout(userId: string) {
  const [row] = await db
    .select()
    .from(workouts)
    .where(and(eq(workouts.userId, userId), isNull(workouts.endedAt)))
    .orderBy(desc(workouts.startedAt))
    .limit(1);
  return row ?? null;
}

export async function assertWorkoutOpen(id: string, userId: string) {
  const [row] = await db
    .select({ endedAt: workouts.endedAt })
    .from(workouts)
    .where(and(eq(workouts.id, id), eq(workouts.userId, userId)))
    .limit(1);
  if (!row) throw createError({ statusCode: 400, statusMessage: "Unknown workout" });
  if (row.endedAt) throw createError({ statusCode: 400, statusMessage: "Workout already finished" });
}
