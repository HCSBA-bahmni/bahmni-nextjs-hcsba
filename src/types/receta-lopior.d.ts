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
  export type RecetaMedicamento = { code?: string | null; origen?: string; display?: string; version?: string | null;
    nivel?: string; drug?: { uuid?: string; name?: string } };
  export interface RecetaTablaTfc {
    etiqueta: string;
    nivel(code: string): string | null;
    condicionDeVenta(code: string): string | null;
    prescribibleComoMc(code: string): boolean;
    comercializado(code: string): boolean;
    forma(code: string): string | null;
    unidadPresentacion(code: string): string | null;
  }
  export interface RecetaServicios {
    catalogo?: { buscar(texto: string, opciones?: { cantidad?: number }): Promise<RecetaMedicamento[]> };
    terminologia: {
      tabla(): Promise<RecetaTablaTfc | null>;
      detalleMedicamento(medicamento: RecetaMedicamento): Promise<unknown>;
    };
  }
  export const UNIDADES_PRESENTACION: Record<string, [string, string] | undefined>;
  export function crearServicios(config: RecetaConfig, anfitrion: RecetaAnfitrion): RecetaServicios;
}

declare module "@lopior2/snre-receta/next" {
  import type { ComponentType } from "react";
  import type { RecetaAnfitrion, RecetaConfig, RecetaServicios } from "@lopior2/snre-receta";
  export const RecetaSnre: ComponentType<{ config: RecetaConfig; patientUuid: string; anfitrion: RecetaAnfitrion; servicios?: RecetaServicios }>;
}
