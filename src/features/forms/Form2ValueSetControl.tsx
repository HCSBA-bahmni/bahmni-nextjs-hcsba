import { useQuery } from "@tanstack/react-query";
import { AutoComplete, type AutoCompleteCompleteEvent } from "primereact/autocomplete";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { MultiSelect } from "primereact/multiselect";
import { SelectButton } from "primereact/selectbutton";
import { useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { getFormValueSet, type FormValueSetOption } from "@/services/bahmni/formValueSets";
import { form2CodedControlStyle, type Form2Control } from "./form2";

interface Props {
  control: Form2Control;
  id: string;
  value: unknown;
  label: string;
  disabled: boolean;
  className?: string;
  limit?: number;
  existing: FormValueSetOption[];
  onChange(value: string | { uuid: string; name: string } | Array<{ uuid: string; name: string }>): void;
}

export function Form2ValueSetControl({ control, id, value, label, disabled, className, limit = 30, existing, onChange }: Props) {
  const url = String(control.properties.url);
  const style = form2CodedControlStyle(control);
  const autocomplete = style === "autocomplete";
  const [suggestions, setSuggestions] = useState<FormValueSetOption[]>([]);
  const [known, setKnown] = useState<FormValueSetOption[]>([]);
  const [input, setInput] = useState<string | FormValueSetOption | null>();
  const [searchError, setSearchError] = useState(false);
  const sequence = useRef(0);
  const catalog = useQuery({ queryKey: ["form2-value-set", url, limit], queryFn: () => getFormValueSet(url, "", limit), enabled: !autocomplete, retry: false });
  const options = [...new Map([...existing, ...known, ...(catalog.data ?? [])].map((option) => [option.value, option])).values()];
  const uuidOf = (entry: unknown) => typeof entry === "string" ? entry : (entry as { uuid?: string } | null)?.uuid;
  const selectedUuid = uuidOf(value);
  const selected = (uuid: unknown) => options.find((option) => option.value === uuid);
  const answer = (uuid: string) => ({ uuid, name: selected(uuid)?.label ?? uuid });
  const complete = async (event: AutoCompleteCompleteEvent) => {
    const version = ++sequence.current;
    setSearchError(false);
    try {
      const results = await getFormValueSet(url, event.query, limit);
      if (version !== sequence.current) return;
      setSuggestions(results);
      setKnown((current) => [...new Map([...current, ...results].map((option) => [option.value, option])).values()]);
    } catch {
      if (version === sequence.current) { setSuggestions([]); setSearchError(true); }
    }
  };
  const unavailable = catalog.isError || searchError;
  return <div className="form2-valueset-control">
    {autocomplete ? <AutoComplete inputId={id} aria-label={label} aria-describedby={unavailable ? `${id}-catalog-error` : undefined} className={className} value={input !== undefined ? input : selected(selectedUuid) ?? (selectedUuid ? { value: selectedUuid, label: (value as { name?: string })?.name ?? selectedUuid } : null)} suggestions={suggestions} field="label" minLength={2} delay={250} disabled={disabled} pt={{ item: { onMouseDown: (event: MouseEvent<HTMLElement>) => event.preventDefault() } }} onBlur={() => setInput(undefined)} completeMethod={(event) => void complete(event)} onChange={(event) => {
      // Free typing is a search, never a coded clinical answer.
      const next: unknown = event.value;
      setInput(next as string | FormValueSetOption | null);
      if (next == null || next === "") onChange("");
      // PrimeReact forceSelection clears a persisted choice when it is absent
      // from the latest search suggestions. Only an explicit selection commits
      // a code; blur discards search text and restores the actual coded label.
    }} onSelect={(event) => { const option = event.value as FormValueSetOption; setInput(undefined); onChange({ uuid: option.value, name: option.label }); }} />
      : style === "multiSelect" ? <MultiSelect inputId={id} className={className} value={Array.isArray(value) ? value.map(uuidOf) : []} options={options} optionLabel="label" optionValue="value" disabled={disabled || catalog.isLoading || catalog.isError} loading={catalog.isLoading} display="chip" onChange={(event) => onChange((event.value as string[] ?? []).map(answer))} />
        : style === "dropdown" ? <Dropdown inputId={id} pt={{ input: { "aria-label": label }, trigger: { "aria-label": `Abrir ${label}` } }} className={className} value={selectedUuid ?? ""} options={options} optionLabel="label" optionValue="value" disabled={disabled || catalog.isLoading || catalog.isError} loading={catalog.isLoading} showClear onChange={(event) => onChange(event.value ? answer(String(event.value)) : "")} />
          : <SelectButton id={id} className={`form2-coded-buttons ${className ?? ""}`} aria-label={label} style={{ "--form2-coded-columns": Math.max(1, Math.min(3, options.length)) } as CSSProperties} value={selectedUuid ?? null} options={options} optionLabel="label" optionValue="value" disabled={disabled || catalog.isLoading || catalog.isError} allowEmpty onChange={(event) => onChange(event.value ? answer(String(event.value)) : "")} />}
    {!autocomplete && catalog.isLoading && <small role="status">Cargando catálogo…</small>}
    {unavailable && <div id={`${id}-catalog-error`} role="alert" className="field-error">No fue posible cargar el catálogo.{autocomplete ? " Vuelva a escribir para reintentar." : <Button type="button" text size="small" label="Reintentar" onClick={() => void catalog.refetch()} />}</div>}
    {!autocomplete && catalog.isSuccess && !catalog.data.length && <small role="status">El catálogo no devolvió opciones.</small>}
  </div>;
}

/** Preserve labels of persisted coded observations, including repeated groups. */
export function existingValueSetOptions(observations: Array<Record<string, unknown>>, conceptUuid: string): FormValueSetOption[] {
  return observations.flatMap((observation) => {
    const nested = Array.isArray(observation.groupMembers) ? existingValueSetOptions(observation.groupMembers as Array<Record<string, unknown>>, conceptUuid) : [];
    if ((observation.concept as { uuid?: string } | undefined)?.uuid !== conceptUuid) return nested;
    const answer = observation.value as { uuid?: string; name?: string | { name?: string; display?: string }; display?: string } | undefined;
    const name = typeof answer?.name === "string" ? answer.name : answer?.name?.name ?? answer?.name?.display ?? answer?.display;
    return answer?.uuid && name ? [...nested, { value: answer.uuid, label: name }] : nested;
  });
}
