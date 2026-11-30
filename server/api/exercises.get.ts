import { asc } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const { user } = await requireSession(event);
  return db.select().from(exercises).where(visibleExercise(user.id)).orderBy(asc(exercises.type), asc(exercises.name));
});
