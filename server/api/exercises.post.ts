import { and, eq } from "drizzle-orm";
import { isEquipment } from "~~/shared/equipment";

export default defineEventHandler(async (event) => {
  const { user } = await requireSession(event);
  const body = await readBody(event);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name) throw createError({ statusCode: 400, statusMessage: "Name is required" });
  if (!isEquipment(body?.type)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid equipment type" });
  }

  // The unique index only covers the user's own names, so a shared one is checked here.
  const [existing] = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(and(eq(exercises.name, name), visibleExercise(user.id)))
    .limit(1);

  const [row] = existing
    ? []
    : await db
        .insert(exercises)
        .values({ userId: user.id, name, type: body.type })
        .onConflictDoNothing()
        .returning();

  if (!row) throw createError({ statusCode: 409, statusMessage: "Exercise already exists" });
  return row;
});
