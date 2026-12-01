import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Form2Renderer } from "./Form2Renderer";
import { form2DefinitionSchema } from "./form2";

describe("Form2 edit and read-back reconciliation", () => {
  it("does not mark read-back metadata as another human edit after saving", async () => {
    const definition = form2DefinitionSchema.parse({ name: "Synthetic", uuid: "form", version: "1", controls: [{ type: "obsControl", id: 1, label: "Note", concept: { uuid: "note", name: "Note", datatype: "Text" } }] });
    const onChange = vi.fn(), onStateChange = vi.fn();
    const view = render(<Form2Renderer definition={definition} onChange={onChange} onStateChange={onStateChange} />);
    expect(onStateChange.mock.lastCall?.[0].revision).toBe(0);
    fireEvent.change(screen.getByRole("textbox", { name: "Note" }), { target: { value: "Synthetic value" } });
    await waitFor(() => expect(onStateChange.mock.lastCall?.[0].revision).toBe(1));
    view.rerender(<Form2Renderer definition={definition} observations={[{ uuid: "saved-observation", concept: { uuid: "note" }, value: "Synthetic value", formFieldPath: "Synthetic.1/1-0", groupMembers: [] }]} onChange={onChange} onStateChange={onStateChange} />);
    expect(onStateChange.mock.lastCall?.[0].revision).toBe(1);
    expect(onStateChange.mock.lastCall?.[0].observations[0].uuid).toBe("saved-observation");
  });
});
