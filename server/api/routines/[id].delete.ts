import { and, eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const { user } = await requireSession(event);
  const id = getRouterParam(event, "id");
  if (!isUuid(id)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid routine id" });
  }
  await db.transaction(async (tx) => {
    // Its sessions lose their routine, and with it the routine's rep range for targets.
    const rows = await tx
      .select({ exerciseId: routineExercises.exerciseId })
      .from(routineExercises)
      .innerJoin(routines, eq(routineExercises.routineId, routines.id))
      .where(and(eq(routines.id, id), eq(routines.userId, user.id)));
    await enqueueHistoryChanged(tx, user.id, rows.map((row) => row.exerciseId));
    await tx.delete(routines).where(and(eq(routines.id, id), eq(routines.userId, user.id)));
  });
  return { ok: true };
});
