import { fireEvent, render, screen } from "@testing-library/react";
import { RoutineQuizDialog } from "../routine-quiz-dialog";

const goals = [
  { code: "GDCOC0001", name: "Estrutura de Dados" },
  { code: "GDCOC0002", name: "Cálculo III" },
];
const next = () => fireEvent.click(screen.getByRole("button", { name: "Continuar" }));

it("collects a work routine and applies the answers", () => {
  const onApply = jest.fn();
  render(<RoutineQuizDialog goals={goals} onApply={onApply} />);
  fireEvent.click(screen.getByRole("button", { name: "Montar pelo quiz de rotina" }));

  fireEvent.click(screen.getByRole("radio", { name: "Sim" }));
  expect(screen.getByLabelText("Começa às")).toHaveValue("09:00");
  fireEvent.change(screen.getByLabelText("Tempo de deslocamento até a UFPB"), {
    target: { value: "30" },
  });
  next();

  fireEvent.click(screen.getByRole("checkbox", { name: "Tarde" }));
  next();

  fireEvent.click(screen.getByRole("radio", { name: /Leve/ }));
  fireEvent.click(screen.getByRole("radio", { name: "Ter menos janelas entre aulas" }));
  next();

  fireEvent.click(screen.getByRole("radio", { name: /Destravar uma cadeira/ }));
  expect(screen.getByRole("button", { name: "Continuar" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Cadeira que você quer destravar"), {
    target: { value: "GDCOC0002" },
  });
  next();

  const summary = screen.getByRole("list", { name: "Resumo do quiz" });
  expect(summary).toHaveTextContent("09:00–18:00");
  expect(summary).toHaveTextContent("Manhã, Noite");
  expect(summary).toHaveTextContent("Até 3 cadeiras");
  expect(summary).toHaveTextContent("Cálculo III");

  fireEvent.click(screen.getByRole("button", { name: "Aplicar ao planejamento" }));
  expect(onApply).toHaveBeenCalledWith(
    expect.objectContaining({
      commitment: { days: [1, 2, 3, 4, 5], start: 540, end: 1080 },
      commuteMinutes: 30,
      shifts: ["M", "N"],
      load: "light",
      layout: "gaps",
      goal: "target",
      target: "GDCOC0002",
    })
  );
});

it("does not continue without at least one shift", () => {
  render(<RoutineQuizDialog goals={[]} onApply={jest.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Montar pelo quiz de rotina" }));
  next();
  for (const name of ["Manhã", "Tarde", "Noite"]) {
    fireEvent.click(screen.getByRole("checkbox", { name }));
  }
  expect(screen.getByRole("alert")).toHaveTextContent("Escolha pelo menos um turno.");
  expect(screen.getByRole("button", { name: "Continuar" })).toBeDisabled();
});
