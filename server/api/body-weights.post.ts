export default defineEventHandler(async (event) => {
  const { user } = await requireSession(event);
  const input = parseBodyWeightInput(await readBody(event));
  const [row] = await db.insert(bodyWeights).values({ ...input, userId: user.id }).returning();
  return row;
});
