import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getFormValueSet } from "@/services/bahmni/formValueSets";
import { Form2ValueSetControl, existingValueSetOptions } from "./Form2ValueSetControl";
import { form2DefinitionSchema } from "./form2";
import { useState } from "react";
vi.mock("@/services/bahmni/formValueSets", () => ({ getFormValueSet: vi.fn() }));
afterEach(() => vi.resetAllMocks());
const makeControl = (properties: Record<string, unknown>) => form2DefinitionSchema.parse({ name: "Synthetic", uuid: "form", controls: [{ type: "obsControl", id: 1, label: "Diagnosis", properties: { ...properties, url: "http://snomed.info/sct?fhir_vs=ecl/%3C%3C404684003" }, concept: { uuid: "question", name: "Coded Diagnosis", datatype: "Coded", answers: [] } }] }).controls[0]!;
function wrapper({ children }: { children: React.ReactNode }) { return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>; }
describe("Form2 dynamic value-set controls", () => {
  it("keeps a newly selected remote answer and code when the controlled field loses focus", async () => {
    vi.mocked(getFormValueSet).mockResolvedValue([{ value: "http://snomed.info/sct/195967001", label: "asma" }]);
    function Controlled() { const [value, setValue] = useState<unknown>(""); return <><Form2ValueSetControl control={makeControl({ autoComplete: true })} id="stable-answer" label="Stable diagnosis" value={value} disabled={false} existing={[]} onChange={setValue} /><output data-testid="coded-answer">{JSON.stringify(value)}</output></>; }
    render(<Controlled />, { wrapper });
    const input = screen.getByRole("combobox", { name: "Stable diagnosis" });
    fireEvent.change(input, { target: { value: "asm" } }); const option = await screen.findByText("asma");
    // Keep combobox focus until the option click commits its code.
    expect(fireEvent.mouseDown(option)).toBe(false); fireEvent.click(option);
    expect(input).toHaveValue("asma"); fireEvent.blur(input); expect(input).toHaveValue("asma");
    expect(screen.getByTestId("coded-answer")).toHaveTextContent('"uuid":"http://snomed.info/sct/195967001"');
  });
  it("loads configured dropdown answers and makes failures recoverable", async () => {
    vi.mocked(getFormValueSet).mockRejectedValueOnce(new Error("Unavailable")).mockResolvedValue([{ value: "system/1", label: "Isolamiento" }]);
    const onChange = vi.fn();
    render(<Form2ValueSetControl control={makeControl({ dropDown: true })} id="isolation" label="Isolation" value="" disabled={false} existing={[]} onChange={onChange} />, { wrapper });
    expect(await screen.findByRole("alert")).toHaveTextContent("No fue posible cargar");
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Abrir Isolation" }));
    fireEvent.click(await screen.findByText("Isolamiento"));
    expect(onChange).toHaveBeenCalledWith({ uuid: "system/1", name: "Isolamiento" });
  });
  it("searches remote autocomplete while preserving existing coded labels", async () => {
    vi.mocked(getFormValueSet).mockResolvedValue([{ value: "http://snomed.info/sct/195967001", label: "asma" }]);
    const onChange = vi.fn();
    render(<Form2ValueSetControl control={makeControl({ autoComplete: true })} id="diagnosis" label="Diagnosis" value="local-uuid" disabled={false} existing={[{ value: "local-uuid", label: "Dato previo" }]} onChange={onChange} />, { wrapper });
    const input = screen.getByRole("combobox", { name: "Diagnosis" });
    expect(input).toHaveValue("Dato previo");
    fireEvent.blur(input);
    expect(input).toHaveValue("Dato previo");
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "asm" } });
    fireEvent.click(await screen.findByText("asma"));
    expect(getFormValueSet).toHaveBeenCalledWith(expect.stringContaining("fhir_vs"), "asm", 30);
    expect(onChange).toHaveBeenCalledWith({ uuid: "http://snomed.info/sct/195967001", name: "asma" });
  });
  it("finds persisted labels in repeated observation groups", () => {
    expect(existingValueSetOptions([{ concept: { uuid: "group" }, groupMembers: [{ concept: { uuid: "question" }, value: { uuid: "answer", name: "Existing" } }] }], "question")).toEqual([{ value: "answer", label: "Existing" }]);
  });
});
