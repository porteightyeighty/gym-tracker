export default defineEventHandler(async (event) => {
  const { user } = await requireSession(event);
  const input = parseRoutineInput(await readBody(event));

  try {
    return await createRoutine(user.id, input);
  } catch (err) {
    rethrowRoutineError(err);
  }
});
