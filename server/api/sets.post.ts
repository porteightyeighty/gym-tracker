import { and, eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const { user } = await requireSession(event);
  const input = parseSetInput(await readBody(event));
  await assertSetMatchesExercise(input, user.id);

  // A set lands in finished history (and so changes analyses) unless it joins an open workout.
  let intoHistory = false;
  if (input.workoutId) {
    // An explicit workout id may target a finished session (backfilling a set).
    const [target] = await db
      .select({ id: workouts.id, endedAt: workouts.endedAt })
      .from(workouts)
      .where(and(eq(workouts.id, input.workoutId), eq(workouts.userId, user.id)))
      .limit(1);
    if (!target) throw createError({ statusCode: 400, statusMessage: "Unknown workout" });
    intoHistory = target.endedAt !== null;
  } else {
    const active = await findActiveWorkout(user.id);
    if (active) input.workoutId = active.id;
    else intoHistory = true;
  }

  try {
    return await db.transaction(async (tx) => {
      // Event first: if the insert then fails (unknown exercise), both roll back together.
      if (intoHistory) await enqueueHistoryChanged(tx, user.id, [input.exerciseId]);
      const [row] = await tx.insert(sets).values({ ...input, userId: user.id }).returning();
      return row;
    });
  } catch (err) {
    rethrowSetError(err);
  }
});
