import { desc, eq } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const { user } = await requireSession(event);
  const query = getQuery(event);
  const limit = Math.min(Math.max(Math.trunc(Number(query.limit)) || 30, 1), 100);
  const offset = Math.max(Math.trunc(Number(query.offset)) || 0, 0);

  const rows = await db
    .select()
    .from(bodyWeights)
    .where(eq(bodyWeights.userId, user.id))
    .orderBy(desc(bodyWeights.measuredAt), desc(bodyWeights.createdAt))
    .limit(limit + 1)
    .offset(offset);

  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
});
