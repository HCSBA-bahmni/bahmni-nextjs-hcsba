declare module "@lopior2/snre-receta" {
  export type RecetaConfig = Record<string, unknown>;
  export interface RecetaRegistro {
    pacienteUuid: string;
    providerUuid?: string;
    lineas: unknown[];
    grupo: string;
    destino: "interno" | "snre" | "web-minsal";
  }
  export interface RecetaResultado {
    linea: { idLocal?: string | null };
    estructurada: boolean;
    motivo: string | null;
  }
  export interface RecetaAnfitrion {
    profesional(): Promise<unknown>;
    paciente(patientUuid: string): Promise<unknown>;
    visitaActiva(patientUuid: string): Promise<{ uuid: string } | null>;
    registrar(request: RecetaRegistro): Promise<RecetaResultado[]>;
    suspender(request: unknown): Promise<boolean>;
    marcarEmitidas(patientUuid: string, orders: unknown[]): Promise<void>;
    estado(patientUuid: string): Promise<unknown>;
  }
  export function configurar(config: RecetaConfig): RecetaConfig;
  export function crearAnfitrionOpenmrs(config: RecetaConfig): RecetaAnfitrion;
}

declare module "@lopior2/snre-receta/next" {
  import type { ComponentType } from "react";
  import type { RecetaAnfitrion, RecetaConfig } from "@lopior2/snre-receta";
  export const RecetaSnre: ComponentType<{ config: RecetaConfig; patientUuid: string; anfitrion: RecetaAnfitrion }>;
}
