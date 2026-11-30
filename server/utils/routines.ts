import { and, asc, desc, eq, exists, inArray, isNotNull, sql } from "drizzle-orm";
import type { RoutineInput } from "./routineInput.ts";

export interface RoutineExerciseRow {
  id: string;
  exerciseId: string;
  name: string;
  type: string;
  position: number;
  targetSets: number | null;
  targetReps: number | null;
  targetWeightKg: string | null;
}

export interface RoutineRow {
  id: string;
  name: string;
  notes: string | null;
  exercises: RoutineExerciseRow[];
}

export async function listRoutines(userId: string): Promise<RoutineRow[]> {
  const routineRows = await db
    .select({ id: routines.id, name: routines.name, notes: routines.notes })
    .from(routines)
    .where(eq(routines.userId, userId))
    .orderBy(asc(routines.name));

  const exerciseRows = await db
    .select({
      id: routineExercises.id,
      routineId: routineExercises.routineId,
      exerciseId: routineExercises.exerciseId,
      name: exercises.name,
      type: exercises.type,
      position: routineExercises.position,
      targetSets: routineExercises.targetSets,
      targetReps: routineExercises.targetReps,
      targetWeightKg: routineExercises.targetWeightKg,
    })
    .from(routineExercises)
    .innerJoin(exercises, eq(routineExercises.exerciseId, exercises.id))
    .innerJoin(routines, eq(routineExercises.routineId, routines.id))
    .where(eq(routines.userId, userId))
    .orderBy(asc(routineExercises.position));

  const byRoutine = new Map<string, RoutineExerciseRow[]>();
  for (const { routineId, ...row } of exerciseRows) {
    const list = byRoutine.get(routineId);
    if (list) list.push(row);
    else byRoutine.set(routineId, [row]);
  }

  return routineRows.map((routine) => ({
    ...routine,
    exercises: byRoutine.get(routine.id) ?? [],
  }));
}

function exerciseValues(routineId: string, input: RoutineInput) {
  return input.exercises.map((row, index) => ({
    routineId,
    exerciseId: row.exerciseId,
    position: index,
    targetSets: row.targetSets,
    targetReps: row.targetReps,
    targetWeightKg: row.targetWeightKg,
  }));
}

/** Routines may only use shared exercises and the user's own. */
async function assertExercisesVisible(tx: Tx, userId: string, input: RoutineInput) {
  const ids = [...new Set(input.exercises.map((row) => row.exerciseId))];
  if (!ids.length) return;
  const found = await tx
    .select({ id: exercises.id })
    .from(exercises)
    .where(and(inArray(exercises.id, ids), visibleExercise(userId)));
  if (found.length !== ids.length) throw createError({ statusCode: 400, statusMessage: "Unknown exercise" });
}

export async function createRoutine(userId: string, input: RoutineInput) {
  return db.transaction(async (tx) => {
    await assertExercisesVisible(tx, userId, input);
    const [routine] = await tx
      .insert(routines)
      .values({ userId, name: input.name, notes: input.notes })
      .returning();
    if (!routine) throw createError({ statusCode: 500, statusMessage: "Could not create routine" });
    if (input.exercises.length) {
      await tx.insert(routineExercises).values(exerciseValues(routine.id, input));
    }
    return routine;
  });
}

export async function replaceRoutine(id: string, userId: string, input: RoutineInput) {
  return db.transaction(async (tx) => {
    const [routine] = await tx
      .update(routines)
      .set({ name: input.name, notes: input.notes })
      .where(and(eq(routines.id, id), eq(routines.userId, userId)))
      .returning();
    if (!routine) return null;
    await assertExercisesVisible(tx, userId, input);

    // Target reps set the rep range for sessions from this routine, so analyses can change.
    const previous = await tx
      .select({ exerciseId: routineExercises.exerciseId })
      .from(routineExercises)
      .where(eq(routineExercises.routineId, id));
    await enqueueHistoryChanged(tx, userId, [
      ...previous.map((row) => row.exerciseId),
      ...input.exercises.map((row) => row.exerciseId),
    ]);

    await tx.delete(routineExercises).where(eq(routineExercises.routineId, id));
    if (input.exercises.length) {
      await tx.insert(routineExercises).values(exerciseValues(id, input));
    }
    return routine;
  });
}

export async function findLastWorkout(userId: string, routineId?: string) {
  // An ended workout with no sets (started, then finished by mistake) must not shadow a real session.
  const hasSets = exists(db.select({ one: sql`1` }).from(sets).where(eq(sets.workoutId, workouts.id)));

  if (routineId) {
    const [byRoutine] = await db
      .select()
      .from(workouts)
      .where(and(eq(workouts.userId, userId), eq(workouts.routineId, routineId), isNotNull(workouts.endedAt), hasSets))
      .orderBy(desc(workouts.startedAt))
      .limit(1);
    if (byRoutine) return byRoutine;
  }

  const [latest] = await db
    .select()
    .from(workouts)
    .where(and(eq(workouts.userId, userId), isNotNull(workouts.endedAt), hasSets))
    .orderBy(desc(workouts.startedAt))
    .limit(1);
  return latest ?? null;
}
