import { desc, eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const { user } = await requireSession(event);
  const query = getQuery(event);
  const limit = Math.min(Math.max(Math.trunc(Number(query.limit)) || 20, 1), 100);
  const offset = Math.max(Math.trunc(Number(query.offset)) || 0, 0);

  const rows = await db
    .select()
    .from(workouts)
    .where(eq(workouts.userId, user.id))
    .orderBy(desc(workouts.startedAt), desc(workouts.createdAt))
    .limit(limit + 1)
    .offset(offset);

  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
});
