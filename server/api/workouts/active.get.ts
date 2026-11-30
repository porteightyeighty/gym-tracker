export default defineEventHandler(async (event) => {
  const { user } = await requireSession(event);
  return findActiveWorkout(user.id);
});
