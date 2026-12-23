/** @jest-environment node */
import {
  applyRoutineAnswers,
  defaultRoutineAnswers,
  DEFAULT_COMMITMENT,
  routineSettings,
  routineWindows,
  type RoutineAnswers,
} from "../routine-quiz";
import { fitsAvailability, meetingsFor } from "../solver";
import { defaultSettings, draftSchema, emptyDraft } from "../types";

const answers = (extra: Partial<RoutineAnswers> = {}): RoutineAnswers => ({
  ...defaultRoutineAnswers,
  ...extra,
});
const fits = (windows: ReturnType<typeof routineWindows>, schedule: string) =>
  meetingsFor(schedule).every(meeting => fitsAvailability(meeting, windows, "blocked"));

describe("routineWindows", () => {
  it("blocks a 9–18 job on weekdays but keeps early morning and evening classes", () => {
    const windows = routineWindows(answers({ commitment: DEFAULT_COMMITMENT }));
    expect(fits(windows, "2M12")).toBe(true); // Monday 07–09 ends when work starts
    expect(fits(windows, "2M1")).toBe(true); // Monday 07–08
    expect(fits(windows, "3M34")).toBe(false); // Tuesday 09–11
    expect(fits(windows, "4T6")).toBe(true); // Wednesday 18–19, right after work
    expect(fits(windows, "5N12")).toBe(true); // Thursday 19:00–20:40
    expect(fits(windows, "6T12")).toBe(false); // Friday 13–15
  });

  it("adds the commute before and after the commitment", () => {
    const windows = routineWindows(answers({ commitment: DEFAULT_COMMITMENT, commuteMinutes: 60 }));
    expect(fits(windows, "2M1")).toBe(true); // 07–08 still free
    expect(fits(windows, "2M2")).toBe(false); // 08–09 is commute
    expect(fits(windows, "2T6")).toBe(false); // 18–19 is commute
    expect(fits(windows, "2N1")).toBe(true);
  });

  it("blocks shifts the person cannot attend and Saturday unless allowed", () => {
    const windows = routineWindows(answers({ shifts: ["N"] }));
    expect(fits(windows, "2M1")).toBe(false);
    expect(fits(windows, "2T1")).toBe(false);
    expect(fits(windows, "2N1")).toBe(true);
    expect(fits(windows, "7N1")).toBe(false);
    expect(fits(routineWindows(answers({ shifts: ["N"], saturday: true })), "7N1")).toBe(true);
  });

  it("ignores the commitment on days the person does not work", () => {
    const windows = routineWindows(
      answers({ commitment: { ...DEFAULT_COMMITMENT, days: [1, 3, 5] } })
    );
    expect(fits(windows, "3M34")).toBe(true); // Tuesday
    expect(fits(windows, "2M34")).toBe(false); // Monday
  });

  it("produces windows the draft schema accepts", () => {
    const draft = applyRoutineAnswers(
      emptyDraft("2027.1"),
      answers({ commitment: DEFAULT_COMMITMENT, commuteMinutes: 30, shifts: ["M", "N"] })
    );
    expect(draftSchema.safeParse(draft).success).toBe(true);
  });
});

describe("routineSettings", () => {
  it("maps load, layout and goal while keeping unrelated settings", () => {
    const current = { ...defaultSettings, allowEquivalents: false, minWorkload: 180 };
    const settings = routineSettings(answers({ load: "light", layout: "gaps" }), current);
    expect(settings).toMatchObject({
      allowEquivalents: false,
      maxClasses: 3,
      maxWorkload: 180,
      minWorkload: 180,
      mode: "gaps",
      maxDays: 5,
      respectAvailability: true,
      availabilityMode: "blocked",
      progressStrategy: "unlock",
      progressTarget: null,
    });
  });

  it("never leaves minimums above the new maximums", () => {
    const current = { ...defaultSettings, minClasses: 5, minWorkload: 300 };
    const settings = routineSettings(answers({ load: "light" }), current);
    expect(settings.minClasses).toBeLessThanOrEqual(settings.maxClasses);
    expect(settings.minWorkload).toBeLessThanOrEqual(settings.maxWorkload);
  });

  it("uses a light load when the goal is a lighter semester", () => {
    const settings = routineSettings(answers({ load: "heavy", goal: "lighter" }), defaultSettings);
    expect(settings.maxClasses).toBe(3);
    expect(settings.progressStrategy).toBe("balanced");
  });

  it("targets a discipline only when one is given", () => {
    expect(
      routineSettings(answers({ goal: "target", target: " GDCOC0081 " }), defaultSettings)
    ).toMatchObject({ progressStrategy: "target", progressTarget: "GDCOC0081" });
    expect(
      routineSettings(answers({ goal: "target", target: "" }), defaultSettings).progressStrategy
    ).toBe("balanced");
  });

  it("allows six days when Saturday is allowed", () => {
    expect(routineSettings(answers({ saturday: true }), defaultSettings).maxDays).toBe(6);
  });
});

it("keeps offers and priorities when applying answers to a draft", () => {
  const draft = {
    ...emptyDraft("2027.1"),
    priorities: { X: "high" as const },
    priorityOrder: ["X"],
  };
  const next = applyRoutineAnswers(draft, answers());
  expect(next.priorities).toEqual({ X: "high" });
  expect(next.priorityOrder).toEqual(["X"]);
  expect(next.offers).toBe(draft.offers);
});
