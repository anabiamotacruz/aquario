import { TIME_SLOTS_BY_PERIOD } from "../calendario/constants";
import { paintAvailability } from "./availability";
import type { PlannerDraft, PlannerSettings, TimeWindow } from "./types";

export type Shift = "M" | "T" | "N";
export type RoutineLoad = "light" | "medium" | "heavy";
export type RoutineGoal = "fastest" | "lighter" | "target";

/** Answers of the guided routine quiz; translated into planner windows and settings. */
export type RoutineAnswers = {
  /** Fixed weekly commitment such as a job or an internship. */
  commitment: {
    /** Planner days, 1 = Monday … 6 = Saturday. */
    days: number[];
    /** Minutes since midnight. */
    start: number;
    end: number;
  } | null;
  /** Extra minutes blocked before and after the commitment (commute). */
  commuteMinutes: number;
  /** Shifts in which classes are acceptable. */
  shifts: Shift[];
  saturday: boolean;
  load: RoutineLoad;
  layout: PlannerSettings["mode"];
  goal: RoutineGoal;
  /** Discipline code used when goal is "target". */
  target: string | null;
};

export const PLANNER_DAYS = [1, 2, 3, 4, 5, 6];
const WEEKDAYS = [1, 2, 3, 4, 5];

const minute = (value: string) => {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
};
export const SHIFT_RANGES: Record<Shift, { start: number; end: number }> = {
  M: {
    start: minute(TIME_SLOTS_BY_PERIOD.M[0].start),
    end: minute(TIME_SLOTS_BY_PERIOD.M[TIME_SLOTS_BY_PERIOD.M.length - 1].end),
  },
  T: {
    start: minute(TIME_SLOTS_BY_PERIOD.T[0].start),
    end: minute(TIME_SLOTS_BY_PERIOD.T[TIME_SLOTS_BY_PERIOD.T.length - 1].end),
  },
  N: {
    start: minute(TIME_SLOTS_BY_PERIOD.N[0].start),
    end: minute(TIME_SLOTS_BY_PERIOD.N[TIME_SLOTS_BY_PERIOD.N.length - 1].end),
  },
};

/** Semester limits per perceived load; workload is in semester hours (a 4-credit class is 60h). */
export const LOAD_LIMITS: Record<RoutineLoad, { maxClasses: number; maxWorkload: number }> = {
  light: { maxClasses: 3, maxWorkload: 180 },
  medium: { maxClasses: 5, maxWorkload: 300 },
  heavy: { maxClasses: 7, maxWorkload: 420 },
};

export const defaultRoutineAnswers: RoutineAnswers = {
  commitment: null,
  commuteMinutes: 0,
  shifts: ["M", "T", "N"],
  saturday: false,
  load: "medium",
  layout: "days",
  goal: "fastest",
  target: null,
};

/** Unavailable windows implied by the answers, over Monday–Saturday. */
export function routineWindows(answers: RoutineAnswers): TimeWindow[] {
  let windows: TimeWindow[] = [];
  const block = (day: number, start: number, end: number) => {
    const from = Math.max(0, start);
    const to = Math.min(1440, end);
    if (to > from) {
      windows = paintAvailability(windows, { day, start: from, end: to, kind: "unavailable" });
    }
  };
  for (const day of PLANNER_DAYS) {
    if (day === 6 && !answers.saturday) {
      block(day, SHIFT_RANGES.M.start, SHIFT_RANGES.N.end);
      continue;
    }
    for (const shift of ["M", "T", "N"] as const) {
      if (!answers.shifts.includes(shift)) {
        block(day, SHIFT_RANGES[shift].start, SHIFT_RANGES[shift].end);
      }
    }
    const commitment = answers.commitment;
    if (commitment && commitment.days.includes(day) && commitment.end > commitment.start) {
      block(
        day,
        commitment.start - answers.commuteMinutes,
        commitment.end + answers.commuteMinutes
      );
    }
  }
  return windows;
}

/** Settings implied by the answers; constraints the quiz does not ask about are left untouched. */
export function routineSettings(
  answers: RoutineAnswers,
  current: PlannerSettings
): PlannerSettings {
  const limits = LOAD_LIMITS[answers.goal === "lighter" ? "light" : answers.load];
  const maxWorkload = limits.maxWorkload;
  const target = answers.goal === "target" ? answers.target?.trim() || null : null;
  return {
    ...current,
    respectAvailability: true,
    availabilityMode: "blocked",
    minClasses: Math.min(current.minClasses, limits.maxClasses),
    maxClasses: limits.maxClasses,
    minWorkload: Math.min(current.minWorkload, maxWorkload),
    maxWorkload,
    maxDays: answers.saturday ? 6 : 5,
    mode: answers.layout,
    progressStrategy: target ? "target" : answers.goal === "fastest" ? "unlock" : "balanced",
    progressTarget: target,
  };
}

/** Replace availability and the quiz-related settings of a draft; offers and priorities stay. */
export function applyRoutineAnswers(draft: PlannerDraft, answers: RoutineAnswers): PlannerDraft {
  return {
    ...draft,
    windows: routineWindows(answers),
    settings: routineSettings(answers, draft.settings),
  };
}

/** Typical full-time job used as the quiz default when the person says they work. */
export const DEFAULT_COMMITMENT = { days: WEEKDAYS, start: 9 * 60, end: 18 * 60 };
