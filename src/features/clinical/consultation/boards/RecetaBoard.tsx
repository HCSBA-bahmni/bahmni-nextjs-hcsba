import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { configurar, crearAnfitrionOpenmrs, crearServicios, UNIDADES_PRESENTACION } from "@lopior2/snre-receta";
import { hasPrivilege } from "@/services/bahmni/auth";
import { useConsultation } from "../ConsultationContext";
import { conDetalleTfcLocal, conTfcEnLinea, recetaTfcConfig } from "../recetaTfc";
import styles from "./RecetaBoard.module.css";

const RecetaSnre = dynamic(() => import("@lopior2/snre-receta/next").then((module) => module.RecetaSnre), {
  ssr: false,
  loading: () => <p role="status">Cargando Receta…</p>,
});

export function RecetaBoard() {
  const { context, isDirty } = useConsultation();
  const client = useQueryClient();
  const [ambiguous, setAmbiguous] = useState(false);
  const visitUuid = context.visit?.uuid;
  const providerUuid = context.provider?.uuid;
  const patientUuid = context.patientUuid;
  const parameters = context.boards.find((board) => board.slug === "receta")?.extensionParams;
  const tfc = useMemo(() => recetaTfcConfig.safeParse(parameters?.tfcLocal).data, [parameters]);
  const tfcEnLinea = parameters?.tfcEnLinea === true;
  const config = useMemo(() => ({
    emisionSnre: "nunca",
    emisionSnreAlta: "nunca",
    origenFarmacos: { modo: "catalogo" },
    terminologia: { tabla: { url: tfc ? "/bahmni/api/receta-tfc" : null } },
    registroBahmni: {
      omodTerminologia: false,
      unidades: parameters?.unidades,
      unidadDispensacionPorOmision: parameters?.unidadDispensacionPorOmision,
    },
  }), [parameters, tfc]);
  const enabled = process.env.NEXT_PUBLIC_RECETA_ENABLED === "true"
    || (process.env.NEXT_PUBLIC_RECETA_LAB === "true"
      && typeof window !== "undefined" && ["127.0.0.1", "localhost"].includes(window.location.hostname));

  const anfitrion = useMemo(() => {
    if (!enabled) return null;
    const base = crearAnfitrionOpenmrs(configurar(config));
    const visitaActiva = async (uuid: string) => {
      if (uuid !== patientUuid) return null;
      const visit = await base.visitaActiva(uuid);
      return visit?.uuid === visitUuid ? visit : null;
    };
    return {
      ...base,
      visitaActiva,
      async registrar(request: Parameters<typeof base.registrar>[0]) {
        if (request.destino !== "interno" || !providerUuid || !await visitaActiva(request.pacienteUuid)) {
          throw new Error("La receta requiere el paciente, proveedor y visita activos de esta consulta.");
        }
        try {
          const result = await base.registrar({ ...request, providerUuid });
          if (result.some(({ linea }) => !linea.idLocal)) throw new Error("Guardado sin identificación de todas las órdenes");
          void client.invalidateQueries({ queryKey: ["consultation-active-medications", patientUuid] });
          void client.invalidateQueries({ queryKey: ["consultation-prescribed-medications", patientUuid] });
          return result;
        } catch (error) {
          if (error instanceof TypeError || (error instanceof Error && /respondió 5\d\d|sin identificación/i.test(error.message))) {
            setAmbiguous(true);
          }
          throw error;
        }
      },
    };
  }, [client, config, enabled, patientUuid, providerUuid, visitUuid]);
  const servicios = useMemo(() => {
    if (!anfitrion || !tfc) return undefined;
    const local = conDetalleTfcLocal(crearServicios(config, anfitrion), tfc, UNIDADES_PRESENTACION);
    return tfcEnLinea ? conTfcEnLinea(local, tfc, "Paracetamol 500 mg") : local;
  }, [anfitrion, config, tfc, tfcEnLinea]);

  if (!anfitrion || !hasPrivilege(context.user, "app:clinical:recetaSnreTab")) return null;
  if (context.mode === "historical" || context.mode === "retrospective" || !visitUuid || !providerUuid) {
    return <p role="status" className="warning-banner">Abra una consulta con visita activa y proveedor para registrar una receta.</p>;
  }
  if (ambiguous) {
    return <p role="alert" className="warning-banner">Verifique el historial de Tratamiento y recargue la consulta antes de volver a enviar la receta.</p>;
  }
  if (isDirty) return <p role="status" className="warning-banner">Guarde los cambios de la consulta antes de registrar la receta.</p>;
  return (
    <section className={styles.receta} aria-label="Receta clínica">
      {tfcEnLinea && tfc && <p>TFC del 8 de abril de 2026 disponible para el medicamento vinculado del piloto.</p>}
      <RecetaSnre key={`${patientUuid}:${visitUuid}`} config={config} patientUuid={patientUuid} anfitrion={anfitrion} servicios={servicios} />
    </section>
  );
}
