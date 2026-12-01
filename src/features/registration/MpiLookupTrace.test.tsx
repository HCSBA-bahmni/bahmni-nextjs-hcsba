import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MpiLookupTrace } from "./MpiLookupTrace";

afterEach(cleanup);
describe("origen de propuestas MPI", () => {
  it("explica la simulación y los guardados reales sin atribuir una fecha nacional", () => {
    render(<MpiLookupTrace lookup={{ outcome: "match-unique", source: "local", patients: [], stale: false, provider: "mpi-local-qa-simulation", syncedAt: "2026-11-19T12:00:00Z", correlationId: "qa-case-a" }} />);
    expect(screen.getByRole("status").textContent).toContain("Simulación de ensayo");
    expect(screen.getByRole("status").textContent).toContain("datos reales del hospital");
    expect(screen.queryByText("Última consulta nacional confirmada")).toBeNull();
    expect(screen.getByText("qa-case-a")).toBeTruthy();
  });
  it("conserva el origen y sello de una consulta nacional real", () => {
    render(<MpiLookupTrace lookup={{ outcome: "match-unique", source: "minsal", patients: [], stale: false, provider: "mpi-minsal-qa", syncedAt: "2026-11-19T12:00:00Z" }} />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByText("MPI MINSAL (QA)")).toBeTruthy();
    expect(screen.getByText("Última consulta nacional confirmada")).toBeTruthy();
  });
});
