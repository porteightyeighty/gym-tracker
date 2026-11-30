import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  primaryKey,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

const owner = () =>
  text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

/** Shared exercises have no owner and are visible to everyone; custom ones belong to one user. */
export const exercises = pgTable(
  "exercises",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: text("type").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("exercises_shared_name_idx").on(t.name).where(sql`${t.userId} is null`),
    uniqueIndex("exercises_user_name_idx").on(t.userId, t.name).where(sql`${t.userId} is not null`),
  ],
);

export const routines = pgTable(
  "routines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    name: text("name").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("routines_user_idx").on(t.userId)],
);

export const routineExercises = pgTable(
  "routine_exercises",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    routineId: uuid("routine_id")
      .notNull()
      .references(() => routines.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    targetSets: integer("target_sets"),
    targetReps: integer("target_reps"),
    targetWeightKg: numeric("target_weight_kg", { precision: 6, scale: 2 }),
  },
  (t) => [index("routine_exercises_routine_idx").on(t.routineId, t.position)],
);

export const workouts = pgTable(
  "workouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    routineId: uuid("routine_id").references(() => routines.id, { onDelete: "set null" }),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("workouts_user_started_at_idx").on(t.userId, t.startedAt), index("workouts_routine_id_idx").on(t.routineId)],
);

export const sets = pgTable(
  "sets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    workoutId: uuid("workout_id").references(() => workouts.id, { onDelete: "set null" }),
    reps: integer("reps").notNull(),
    weightKg: numeric("weight_kg", { precision: 6, scale: 2 }).notNull(),
    performedAt: timestamp("performed_at", { withTimezone: true }).notNull(),
    notes: text("notes"),
    rpe: numeric("rpe", { precision: 3, scale: 1 }),
    // Cardio entries only (exercise type "cardio"): duration is required there, reps and weight are 0.
    durationSeconds: integer("duration_seconds"),
    distanceKm: numeric("distance_km", { precision: 7, scale: 2 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sets_user_performed_at_idx").on(t.userId, t.performedAt), index("sets_workout_id_idx").on(t.workoutId)],
);

export const bodyWeights = pgTable(
  "body_weights",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    weightKg: numeric("weight_kg", { precision: 6, scale: 2 }).notNull(),
    measuredAt: timestamp("measured_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("body_weights_user_measured_at_idx").on(t.userId, t.measuredAt)],
);

/**
 * Transactional outbox: routes write an event in the same transaction as the change, and the
 * worker (`worker/`) claims rows with FOR UPDATE SKIP LOCKED. Rows with attempts >= the worker's
 * limit and no processed_at are dead letters.
 */
export const outbox = pgTable(
  "outbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind").notNull(),
    payload: jsonb("payload").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    availableAt: timestamp("available_at", { withTimezone: true }).notNull().defaultNow(),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    processedAt: timestamp("processed_at", { withTimezone: true }),
  },
  (t) => [index("outbox_pending_idx").on(t.processedAt, t.availableAt)],
);

/** Derived from sets by the worker; safe to truncate and rebuild with `npm run analyses:replay`. */
export const exerciseAnalyses = pgTable(
  "exercise_analyses",
  {
    userId: owner(),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    /** "load" scores sessions by best e1RM in kg; "reps" (every working set at 0 kg) by most reps. */
    mode: text("mode").notNull(),
    sessions: integer("sessions").notNull(),
    bestValue: numeric("best_value", { precision: 8, scale: 2 }),
    sessionsSinceBest: integer("sessions_since_best").notNull(),
    plateau: boolean("plateau").notNull(),
    targetWeightKg: numeric("target_weight_kg", { precision: 6, scale: 2 }),
    targetReps: integer("target_reps"),
    repRangeLow: integer("rep_range_low"),
    repRangeHigh: integer("rep_range_high"),
    targetReason: text("target_reason"),
    lastSessionAt: timestamp("last_session_at", { withTimezone: true }),
    computedAt: timestamp("computed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.exerciseId] })],
);

/** One row per set that beat every earlier session at the time it was performed. */
export const personalRecords = pgTable(
  "personal_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    setId: uuid("set_id")
      .notNull()
      .references(() => sets.id, { onDelete: "cascade" }),
    /** "e1rm", "weight" (heaviest at this rep count) or "reps" (most reps at 0 kg). */
    kind: text("kind").notNull(),
    reps: integer("reps").notNull(),
    weightKg: numeric("weight_kg", { precision: 6, scale: 2 }).notNull(),
    value: numeric("value", { precision: 8, scale: 2 }).notNull(),
    performedAt: timestamp("performed_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex("personal_records_set_kind_idx").on(t.setId, t.kind),
    index("personal_records_user_exercise_idx").on(t.userId, t.exerciseId),
  ],
);
