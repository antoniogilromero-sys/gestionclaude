import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/AppShell";
import { toISODateLocal, parseLocalDate, lunesDe } from "@/lib/date";
import { RepartoGrid } from "./RepartoGrid";

function primerDiaMes(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function ultimoDiaMes(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0);
}

export default async function RepartoPage({
  searchParams,
}: {
  searchParams: Promise<{ semana?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("nombre, rol")
    .eq("id", user.id)
    .single();

  if (!perfil || perfil.rol === "pendiente") redirect("/");
  const esDirector = perfil.rol === "director";

  const params = await searchParams;
  const base = params.semana ? parseLocalDate(params.semana) : new Date();
  const semanaDate = lunesDe(base);

  // Ventana del entrenador: solo ve hasta la semana que "se abre" el
  // sábado anterior, es decir 2 días antes de su lunes. El director no
  // tiene límite. (Ej.: la semana del lunes 14 se abre el sábado 12.)
  const hoy = new Date();
  const maxLunesEntrenador = lunesDe(
    new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 2),
  );
  if (!esDirector && semanaDate.getTime() > maxLunesEntrenador.getTime()) {
    redirect(`/reparto?semana=${toISODateLocal(maxLunesEntrenador)}`);
  }

  const semana = toISODateLocal(semanaDate);

  const anteriorDate = new Date(semanaDate);
  anteriorDate.setDate(semanaDate.getDate() - 7);
  const siguienteDate = new Date(semanaDate);
  siguienteDate.setDate(semanaDate.getDate() + 7);
  const puedeAvanzar =
    esDirector || siguienteDate.getTime() <= maxLunesEntrenador.getTime();

  // El coste semanal (sueldos) es un dato solo para el director — a un
  // entrenador no le hace falta ver lo que cobra el resto del equipo, así
  // que ni se pide si no es director.
  const [{ data: grupos }, { data: entrenadores }, { data: asignaciones }] = await Promise.all([
    supabase
      .from("grupos")
      .select("id, nombre, disciplina, dias, hora_inicio, hora_fin, orden")
      .eq("activo", true)
      .order("orden")
      .order("id"),
    // Via función (security definer): `perfiles` solo la lee entera el
    // director, y aquí hace falta que el entrenador también vea el nombre
    // del resto del equipo para saber quién va a cada grupo.
    supabase.rpc("entrenadores_visibles"),
    supabase
      .from("asignaciones")
      .select("grupo_id, entrenador_id")
      .eq("semana", semana),
  ]);

  let tarifas: { entrenador_id: string; disciplina: string; euros_hora: number }[] = [];
  // Un corte por cada mes que toca la semana que se está viendo (dos si va a
  // caballo entre dos meses), cada uno del día 1 al último día.
  let mesesCorte: {
    inicio: string;
    fin: string;
    semanas: { semana: string; asignaciones: { grupo_id: number; entrenador_id: string }[] }[];
  }[] = [];
  // Competiciones del calendario de esos meses (el coste de cada una cae en
  // la semana y el mes de su fecha), quién va a cada una, y las cuatro
  // personas que pueden aparecer. Solo para el director: es dinero.
  let competicionesMes: { id: number; nombre: string; fecha: string | null }[] = [];
  let asignacionesCompeticion: { competicion_id: number; entrenador_id: string }[] = [];
  let entrenadoresCompeticion: { id: string; nombre: string }[] = [];
  let errorCompeticiones: string | null = null;
  if (esDirector) {
    const { data } = await supabase
      .from("tarifas_entrenador")
      .select("entrenador_id, disciplina, euros_hora");
    tarifas = data ?? [];

    // Coste acumulado de cada mes natural que toca esta semana — mismo
    // criterio que /pagos: del día 1 al último, aunque haya semanas a
    // caballo (por eso se pide desde el lunes de la semana del día 1).
    const domingo = new Date(semanaDate);
    domingo.setDate(semanaDate.getDate() + 6);
    const meses = [semanaDate, domingo]
      .filter((d, i) => i === 0 || d.getMonth() !== semanaDate.getMonth())
      .map((d) => ({ primero: primerDiaMes(d), ultimo: ultimoDiaMes(d) }));
    const mesInicio = toISODateLocal(meses[0].primero);
    const mesFin = toISODateLocal(meses[meses.length - 1].ultimo);
    const { data: asignacionesMes } = await supabase
      .from("asignaciones")
      .select("semana, grupo_id, entrenador_id")
      .gte("semana", toISODateLocal(lunesDe(meses[0].primero)))
      .lte("semana", mesFin)
      .order("semana");

    const semanasMes = [...new Set((asignacionesMes ?? []).map((a) => a.semana))].sort();
    mesesCorte = meses.map(({ primero, ultimo }) => {
      const desde = toISODateLocal(lunesDe(primero));
      const fin = toISODateLocal(ultimo);
      return {
        inicio: toISODateLocal(primero),
        fin,
        semanas: semanasMes
          .filter((s) => s >= desde && s <= fin)
          .map((s) => ({
            semana: s,
            asignaciones: (asignacionesMes ?? []).filter((a) => a.semana === s),
          })),
      };
    });

    const [compes, quienes] = await Promise.all([
      supabase
        .from("proximas_competiciones")
        .select("id, nombre, fecha")
        .eq("es_escolar", true) // solo las del Circuito Escolar se cobran
        .gte("fecha", mesInicio)
        .lte("fecha", mesFin)
        .order("fecha"),
      supabase.rpc("entrenadores_competicion"),
    ]);
    if (compes.error || quienes.error) {
      // Lo más probable: falta ejecutar docs/migracion_competiciones_entrenadores.sql
      errorCompeticiones = (compes.error ?? quienes.error)?.message ?? null;
    } else {
      competicionesMes = compes.data ?? [];
      entrenadoresCompeticion = quienes.data ?? [];
      const ids = competicionesMes.map((c) => c.id);
      if (ids.length > 0) {
        const { data } = await supabase
          .from("competicion_entrenador")
          .select("competicion_id, entrenador_id")
          .in("competicion_id", ids);
        asignacionesCompeticion = data ?? [];
      }
    }
  }

  return (
    <AppShell nombre={perfil.nombre} rol={perfil.rol}>
      <RepartoGrid
        key={semana}
        esDirector={esDirector}
        semana={semana}
        semanaAnterior={toISODateLocal(anteriorDate)}
        semanaSiguiente={toISODateLocal(siguienteDate)}
        puedeAvanzar={puedeAvanzar}
        grupos={grupos ?? []}
        entrenadores={entrenadores ?? []}
        asignacionesIniciales={asignaciones ?? []}
        tarifas={tarifas}
        mesesCorte={mesesCorte}
        competicionesMes={competicionesMes}
        asignacionesCompeticion={asignacionesCompeticion}
        entrenadoresCompeticion={entrenadoresCompeticion}
        errorCompeticiones={errorCompeticiones}
      />
    </AppShell>
  );
}
