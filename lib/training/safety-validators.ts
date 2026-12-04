import {
  EQUIPMENT_ACCESSORIES,
  EQUIPMENT_ALIASES,
  EQUIPMENT_TYPES,
  RECOVERY_WINDOW_HOURS,
  WEEKLY_VOLUME_CAPS,
} from '@/lib/constants';
import type {
  CatalogEquipment,
  Exercise,
  GeneratedWorkoutPlan,
  PreferredSplit,
  RecommendedSplit,
  SessionExercise,
  SplitResolution,
  TrainingSafetyValidationResult,
  TrainingSafetyViolation,
  UserProfile,
} from '@/types';
import { countWeeklySetsByMuscle } from '@/lib/training/volume';

type PlannedExerciseSummary = Pick<SessionExercise, 'sets' | 'exercise'>;

function createResult(
  violations: TrainingSafetyViolation[]
): TrainingSafetyValidationResult {
  return { ok: violations.length === 0, violations };
}

function createExerciseLookup(exercises: readonly Exercise[]): Map<string, Exercise> {
  return new Map(exercises.map((exercise) => [exercise.id, exercise]));
}

function addMissingExerciseViolation(
  violations: TrainingSafetyViolation[],
  exerciseId: string,
  weekNumber: number,
  sessionDate: string
): void {
  violations.push({
    code: 'missing_exercise',
    exerciseId,
    weekNumber,
    sessionDate,
    message: `Exercise ${exerciseId} is missing from the supplied catalog.`,
  });
}

export function validateWeeklyVolume(
  plan: GeneratedWorkoutPlan,
  exercises: readonly Exercise[],
  experienceLevel: UserProfile['experienceLevel']
): TrainingSafetyValidationResult {
  const exerciseById = createExerciseLookup(exercises);
  const violations: TrainingSafetyViolation[] = [];
  const maxSets = WEEKLY_VOLUME_CAPS[experienceLevel].max;

  for (const microcycle of plan.microcycles) {
    const plannedExercises: PlannedExerciseSummary[] = [];

    for (const session of microcycle.sessions) {
      for (const plannedExercise of session.exercises) {
        const exercise = exerciseById.get(plannedExercise.exerciseId);
        if (!exercise) {
          addMissingExerciseViolation(
            violations,
            plannedExercise.exerciseId,
            microcycle.weekNumber,
            session.date
          );
          continue;
        }

        plannedExercises.push({ sets: plannedExercise.sets, exercise });
      }
    }

    const setsByMuscle = countWeeklySetsByMuscle(plannedExercises);
    for (const [muscleGroup, actualSets] of Object.entries(setsByMuscle)) {
      if (actualSets > maxSets) {
        violations.push({
          code: 'weekly_volume_exceeded',
          weekNumber: microcycle.weekNumber,
          muscleGroup,
          actualSets,
          maxSets,
          message: `${muscleGroup} has ${actualSets} sets in week ${microcycle.weekNumber}, above the ${maxSets}-set cap.`,
        });
      }
    }
  }

  return createResult(violations);
}

export function validateEquipment(
  plan: GeneratedWorkoutPlan,
  exercises: readonly Exercise[],
  availableEquipment: readonly CatalogEquipment[]
): TrainingSafetyValidationResult {
  const violations: TrainingSafetyViolation[] = [];
  const knownEquipment = new Set<string>([...EQUIPMENT_TYPES, ...EQUIPMENT_ACCESSORIES]);
  const available = new Set<string>();

  for (const item of availableEquipment) {
    if (!knownEquipment.has(item)) {
      violations.push({ code: 'invalid_equipment', equipment: item, message: `Unknown available equipment: ${item}.` });
    } else if (item !== 'full_gym') {
      available.add(item);
    }
  }
  if (available.size === 0) {
    violations.push({
      code: 'invalid_equipment',
      message: 'Explicitly confirmed equipment is required; full_gym alone does not identify available items.',
    });
  }

  const exerciseById = createExerciseLookup(exercises);
  const seenIds = new Set<string>();
  const ambiguousIds = new Set<string>();
  for (const exercise of exercises) {
    if (seenIds.has(exercise.id)) ambiguousIds.add(exercise.id);
    seenIds.add(exercise.id);
  }

  for (const microcycle of plan.microcycles) {
    for (const session of microcycle.sessions) {
      for (const plannedExercise of session.exercises) {
        const exerciseId = plannedExercise.exerciseId;
        const exercise = exerciseById.get(exerciseId);
        if (!exercise) {
          addMissingExerciseViolation(violations, exerciseId, microcycle.weekNumber, session.date);
          continue;
        }
        if (ambiguousIds.has(exerciseId)) {
          violations.push({
            code: 'ambiguous_exercise', exerciseId, weekNumber: microcycle.weekNumber,
            sessionDate: session.date, message: `Exercise ${exerciseId} occurs more than once in the catalog.`,
          });
          continue;
        }
        if (!Array.isArray(exercise.equipment) || exercise.equipment.length === 0) {
          violations.push({
            code: 'invalid_equipment', exerciseId, weekNumber: microcycle.weekNumber,
            sessionDate: session.date, message: `Exercise ${exerciseId} has no equipment requirements.`,
          });
          continue;
        }
        for (const rawItem of exercise.equipment) {
          const item = Object.hasOwn(EQUIPMENT_ALIASES, rawItem) ? EQUIPMENT_ALIASES[rawItem] : rawItem;
          if (!knownEquipment.has(item) || item === 'full_gym') {
            violations.push({
              code: 'invalid_equipment', exerciseId, weekNumber: microcycle.weekNumber,
              sessionDate: session.date, equipment: rawItem,
              message: `Exercise ${exerciseId} has an unknown or non-specific equipment requirement: ${rawItem}.`,
            });
          } else if (!available.has(item)) {
            violations.push({
              code: 'unavailable_equipment', exerciseId, weekNumber: microcycle.weekNumber,
              sessionDate: session.date, equipment: item,
              message: `Exercise ${exerciseId} requires unavailable equipment: ${item}.`,
            });
          }
        }
      }
    }
  }

  return createResult(violations);
}

export function resolveSplit(daysPerWeek: number, preferredSplit: PreferredSplit): SplitResolution {
  if (!Number.isInteger(daysPerWeek) || daysPerWeek < 2 || daysPerWeek > 6 ||
    !['full_body', 'upper_lower', 'ppl', 'no_preference'].includes(preferredSplit)) {
    return {
      ok: false,
      recommendedSplit: null,
      violations: [{ code: 'invalid_split_input', message: 'Choose 2–6 training days and a valid split preference.' }],
    };
  }

  const defaults: Record<number, RecommendedSplit> = {
    2: 'full_body', 3: 'full_body', 4: 'upper_lower', 5: 'ppl_upper_lower', 6: 'ppl',
  };
  const conflict = preferredSplit === 'ppl' && daysPerWeek <= 3;
  const recommendedSplit = preferredSplit === 'no_preference' || conflict
    ? defaults[daysPerWeek]
    : preferredSplit;
  const violations: TrainingSafetyViolation[] = conflict
    ? [{
        code: 'split_conflict',
        message: `At ${daysPerWeek} days per week, a PPL split provides less frequent training; full body is recommended.`,
      }]
    : [];
  return { ...createResult(violations), recommendedSplit };
}

export function validateRecovery(
  plan: GeneratedWorkoutPlan,
  exercises: readonly Exercise[]
): TrainingSafetyValidationResult {
  const exerciseById = createExerciseLookup(exercises);
  const violations: TrainingSafetyViolation[] = [];
  const sessions: Array<{
    date: string;
    timestamp: number;
    muscleGroups: Set<string>;
    order: number;
  }> = [];
  let order = 0;

  for (const microcycle of plan.microcycles) {
    for (const session of microcycle.sessions) {
      const muscleGroups = new Set<string>();

      for (const plannedExercise of session.exercises) {
        const exercise = exerciseById.get(plannedExercise.exerciseId);
        if (!exercise) {
          addMissingExerciseViolation(
            violations,
            plannedExercise.exerciseId,
            microcycle.weekNumber,
            session.date
          );
          continue;
        }

        muscleGroups.add(exercise.muscleGroup);
      }

      sessions.push({
        date: session.date,
        timestamp: Date.parse(`${session.date}T00:00:00.000Z`),
        muscleGroups,
        order: order++,
      });
    }
  }

  sessions.sort((left, right) => left.timestamp - right.timestamp || left.order - right.order);

  const lastExposureByMuscle = new Map<string, { date: string; timestamp: number }>();
  const minimumRecoveryMs = RECOVERY_WINDOW_HOURS.min * 60 * 60 * 1000;

  for (const session of sessions) {
    for (const muscleGroup of session.muscleGroups) {
      const previousExposure = lastExposureByMuscle.get(muscleGroup);
      if (previousExposure) {
        const gapMs = session.timestamp - previousExposure.timestamp;
        if (gapMs < minimumRecoveryMs) {
          const gapHours = gapMs / (60 * 60 * 1000);
          violations.push({
            code: 'insufficient_recovery',
            muscleGroup,
            previousSessionDate: previousExposure.date,
            sessionDate: session.date,
            gapHours,
            message: `${muscleGroup} has only ${gapHours} hours of recovery between ${previousExposure.date} and ${session.date}; at least ${RECOVERY_WINDOW_HOURS.min} hours are required.`,
          });
        }
      }

      lastExposureByMuscle.set(muscleGroup, {
        date: session.date,
        timestamp: session.timestamp,
      });
    }
  }

  return createResult(violations);
}
