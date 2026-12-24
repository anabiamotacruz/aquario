"use client";

import { useState, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/client/utils";
import { timeLabel } from "@/lib/shared/planner/solver";
import {
  DEFAULT_COMMITMENT,
  LOAD_LIMITS,
  PLANNER_DAYS,
  defaultRoutineAnswers,
  type RoutineAnswers,
  type RoutineGoal,
  type RoutineLoad,
  type Shift,
} from "@/lib/shared/planner/routine-quiz";
import { dayNames, selectClass } from "./availability-editor";

const steps = ["Rotina", "Turnos", "Ritmo", "Objetivo", "Resumo"] as const;
const shiftNames: Record<Shift, string> = { M: "Manhã", T: "Tarde", N: "Noite" };
const loadOptions: { value: RoutineLoad; label: string }[] = [
  { value: "light", label: "Leve" },
  { value: "medium", label: "Média" },
  { value: "heavy", label: "Pesada" },
];
const goalOptions: { value: RoutineGoal; label: string; hint: string }[] = [
  {
    value: "fastest",
    label: "Formar mais rápido",
    hint: "Prioriza cadeiras que liberam outras.",
  },
  { value: "lighter", label: "Período mais leve", hint: "Menos cadeiras, sem pressa." },
  {
    value: "target",
    label: "Destravar uma cadeira",
    hint: "Prioriza o caminho até uma cadeira específica.",
  },
];
const toMinutes = (value: string) => {
  const [h, m] = value.split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : 0;
};

function Choice({
  selected,
  onSelect,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors",
        selected ? "border-primary bg-primary/10 font-medium ring-1 ring-primary" : "hover:bg-muted"
      )}
    >
      {children}
    </button>
  );
}

/** Guided questions that fill availability and limits so the person does not paint the grid. */
export function RoutineQuizDialog({
  goals,
  onApply,
}: {
  goals: { code: string; name: string }[];
  onApply: (answers: RoutineAnswers) => void;
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<RoutineAnswers>(defaultRoutineAnswers);
  const set = (change: Partial<RoutineAnswers>) =>
    setAnswers(previous => ({ ...previous, ...change }));
  const commitment = answers.commitment;
  const invalid =
    (step === 0 &&
      commitment !== null &&
      (commitment.days.length === 0 || commitment.end <= commitment.start)) ||
    (step === 1 && answers.shifts.length === 0) ||
    (step === 3 && answers.goal === "target" && !answers.target);
  const limits = LOAD_LIMITS[answers.goal === "lighter" ? "light" : answers.load];
  const targetName = goals.find(goal => goal.code === answers.target)?.name;

  const reset = (value: boolean) => {
    setOpen(value);
    if (value) {
      setStep(0);
    }
  };
  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="gap-1.5">
          <Sparkles size={14} />
          Montar pelo quiz de rotina
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Monte o meu período</DialogTitle>
          <DialogDescription>
            Passo {step + 1} de {steps.length}: {steps[step]}
          </DialogDescription>
        </DialogHeader>

        {step === 0 && (
          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-medium">
              Você trabalha, estagia ou tem outro compromisso fixo na semana?
            </legend>
            <div role="radiogroup" className="grid grid-cols-2 gap-2">
              <Choice
                selected={commitment !== null}
                onSelect={() => set({ commitment: commitment ?? DEFAULT_COMMITMENT })}
              >
                Sim
              </Choice>
              <Choice selected={commitment === null} onSelect={() => set({ commitment: null })}>
                Não
              </Choice>
            </div>
            {commitment && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-3">
                  {PLANNER_DAYS.map(day => (
                    <label key={day} className="flex items-center gap-1.5 text-sm">
                      <Checkbox
                        checked={commitment.days.includes(day)}
                        onCheckedChange={value =>
                          set({
                            commitment: {
                              ...commitment,
                              days:
                                value === true
                                  ? [...commitment.days, day].sort((a, b) => a - b)
                                  : commitment.days.filter(item => item !== day),
                            },
                          })
                        }
                      />
                      {dayNames[day - 1]}
                    </label>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="routine-start">Começa às</Label>
                    <Input
                      id="routine-start"
                      type="time"
                      value={timeLabel(commitment.start)}
                      onChange={e =>
                        set({ commitment: { ...commitment, start: toMinutes(e.target.value) } })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor="routine-end">Termina às</Label>
                    <Input
                      id="routine-end"
                      type="time"
                      value={timeLabel(commitment.end)}
                      onChange={e =>
                        set({ commitment: { ...commitment, end: toMinutes(e.target.value) } })
                      }
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="routine-commute">Tempo de deslocamento até a UFPB</Label>
                  <select
                    id="routine-commute"
                    className={selectClass}
                    value={answers.commuteMinutes}
                    onChange={e => set({ commuteMinutes: Number(e.target.value) })}
                  >
                    {[0, 15, 30, 45, 60, 90].map(value => (
                      <option key={value} value={value}>
                        {value === 0 ? "Não preciso considerar" : `${value} minutos`}
                      </option>
                    ))}
                  </select>
                </div>
                {commitment.days.length === 0 && (
                  <p role="alert" className="text-xs text-destructive">
                    Marque pelo menos um dia.
                  </p>
                )}
                {commitment.end <= commitment.start && (
                  <p role="alert" className="text-xs text-destructive">
                    O fim deve ser depois do início.
                  </p>
                )}
              </div>
            )}
          </fieldset>
        )}

        {step === 1 && (
          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-medium">
              Em quais turnos você pode ter aula?
            </legend>
            <div className="flex flex-wrap gap-4">
              {(["M", "T", "N"] as const).map(shift => (
                <label key={shift} className="flex items-center gap-1.5 text-sm">
                  <Checkbox
                    checked={answers.shifts.includes(shift)}
                    onCheckedChange={value =>
                      set({
                        shifts:
                          value === true
                            ? [...answers.shifts, shift]
                            : answers.shifts.filter(item => item !== shift),
                      })
                    }
                  />
                  {shiftNames[shift]}
                </label>
              ))}
            </div>
            <label className="flex items-center gap-1.5 text-sm">
              <Checkbox
                checked={answers.saturday}
                onCheckedChange={value => set({ saturday: value === true })}
              />
              Posso ter aula no sábado
            </label>
            {answers.shifts.length === 0 && (
              <p role="alert" className="text-xs text-destructive">
                Escolha pelo menos um turno.
              </p>
            )}
          </fieldset>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <fieldset>
              <legend className="mb-2 text-sm font-medium">
                Que carga você consegue encarar neste período?
              </legend>
              <div role="radiogroup" className="grid grid-cols-3 gap-2">
                {loadOptions.map(option => (
                  <Choice
                    key={option.value}
                    selected={answers.load === option.value}
                    onSelect={() => set({ load: option.value })}
                  >
                    <span className="block font-medium">{option.label}</span>
                    <span className="text-xs text-muted-foreground">
                      até {LOAD_LIMITS[option.value].maxClasses} cadeiras
                    </span>
                  </Choice>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">
                Como prefere distribuir as aulas?
              </legend>
              <div role="radiogroup" className="grid gap-2">
                <Choice
                  selected={answers.layout === "days"}
                  onSelect={() => set({ layout: "days" })}
                >
                  Ir à UFPB em menos dias
                </Choice>
                <Choice
                  selected={answers.layout === "gaps"}
                  onSelect={() => set({ layout: "gaps" })}
                >
                  Ter menos janelas entre aulas
                </Choice>
              </div>
            </fieldset>
          </div>
        )}

        {step === 3 && (
          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-medium">Qual o objetivo deste período?</legend>
            <div role="radiogroup" className="grid gap-2">
              {goalOptions.map(option => (
                <Choice
                  key={option.value}
                  selected={answers.goal === option.value}
                  onSelect={() => set({ goal: option.value })}
                >
                  <span className="block font-medium">{option.label}</span>
                  <span className="text-xs text-muted-foreground">{option.hint}</span>
                </Choice>
              ))}
            </div>
            {answers.goal === "target" && (
              <div>
                <Label htmlFor="routine-target">Cadeira que você quer destravar</Label>
                <select
                  id="routine-target"
                  className={selectClass}
                  value={answers.target ?? ""}
                  onChange={e => set({ target: e.target.value || null })}
                >
                  <option value="">Escolha uma cadeira</option>
                  {goals.map(goal => (
                    <option key={goal.code} value={goal.code}>
                      {goal.name} ({goal.code})
                    </option>
                  ))}
                </select>
                {goals.length === 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Escolha seu curso no planejador para listar as cadeiras pendentes.
                  </p>
                )}
              </div>
            )}
          </fieldset>
        )}

        {step === 4 && (
          <div className="space-y-2 text-sm">
            <ul className="list-disc space-y-1 pl-5" aria-label="Resumo do quiz">
              <li>
                {commitment
                  ? `Compromisso ${commitment.days.map(day => dayNames[day - 1]).join(", ")}, ${timeLabel(commitment.start)}–${timeLabel(commitment.end)}${answers.commuteMinutes ? `, com ${answers.commuteMinutes} min de deslocamento` : ""}`
                  : "Sem compromisso fixo"}
              </li>
              <li>
                Turnos: {answers.shifts.map(shift => shiftNames[shift]).join(", ")}
                {answers.saturday ? ", incluindo sábado" : ", sem sábado"}
              </li>
              <li>
                Até {limits.maxClasses} cadeiras e {limits.maxWorkload}h no período
              </li>
              <li>
                {goalOptions.find(option => option.value === answers.goal)?.label}
                {answers.goal === "target" && targetName ? `: ${targetName}` : ""}
              </li>
            </ul>
            <p className="text-xs text-muted-foreground">
              Isso substitui os horários marcados em “Seus horários” e ajusta os limites. Você pode
              mudar tudo depois. A grade só é montada com as turmas que o SIGAA publicar para o
              período.
            </p>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          {step > 0 && (
            <Button type="button" variant="ghost" onClick={() => setStep(step - 1)}>
              Voltar
            </Button>
          )}
          {step < steps.length - 1 ? (
            <Button type="button" disabled={invalid} onClick={() => setStep(step + 1)}>
              Continuar
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => {
                onApply(answers);
                setOpen(false);
              }}
            >
              Aplicar ao planejamento
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
