export default defineEventHandler(async (event) => {
  const { user } = await requireSession(event);
  return { items: await listRoutines(user.id) };
});
