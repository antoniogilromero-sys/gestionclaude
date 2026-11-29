"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { setAsignacion, copiarSemanaAnterior, setCompeticionEntrenador, enviarRepartoPorEmail } from "./actions";
import {
  calcularFilas,
  costeCompeticiones,
  gruposEntreFechas,
  DISCIPLINA_LABEL,
  DISCIPLINA_TAG,
  EUROS_COMPETICION,
  type AsignacionCompeticion,
  type Grupo,
  type Tarifa,
} from "@/lib/costes";

type Entrenador = { id: string; nombre: string };
type Asignacion = { grupo_id: number; entrenador_id: string };
type Competicion = { id: number; nombre: string; fecha: string | null };

function key(grupoId: number, entrenadorId: string) {
  return `${grupoId}:${entrenadorId}`;
}

const DIA_ORDEN: Record<string, number> = {
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
  domingo: 7,
};
const DIA_LABEL: Record<string, string> = {
  lunes: "Lunes",
  martes: "Martes",
  miercoles: "Miércoles",
  jueves: "Jueves",
  viernes: "Viernes",
  sabado: "Sábado",
  domingo: "Domingo",
};

// El día "principal" de un grupo es el primero de la semana en el que
// entrena (los grupos que van martes y jueves salen bajo el martes).
function diaPrincipal(g: Grupo) {
  const idx = g.dias.map((d) => DIA_ORDEN[d] ?? 99);
  return idx.length ? Math.min(...idx) : 99;
}

function ordenarGrupos(a: Grupo, b: Grupo) {
  const da = diaPrincipal(a);
  const db = diaPrincipal(b);
  if (da !== db) return da - db;
  const ha = a.hora_inicio ?? "99:99";
  const hb = b.hora_inicio ?? "99:99";
  if (ha !== hb) return ha < hb ? -1 : 1;
  return (a.orden ?? 9999) - (b.orden ?? 9999) || a.id - b.id;
}

type MesCorte = {
  inicio: string;
  fin: string;
  semanas: { semana: string; asignaciones: Asignacion[] }[];
};

function formatSemana(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const inicio = new Date(y, m - 1, d);
  const fin = new Date(inicio);
  fin.setDate(inicio.getDate() + 6);
  const fmt = (dt: Date) =>
    `${String(dt.getDate()).padStart(2, "0")}/${String(dt.getMonth() + 1).padStart(2, "0")}`;
  return `${fmt(inicio)} – ${fmt(fin)}`;
}

export function RepartoGrid({
  esDirector,
  semana,
  semanaAnterior,
  semanaSiguiente,
  puedeAvanzar,
  grupos,
  entrenadores,
  asignacionesIniciales,
  tarifas,
  mesesCorte,
  competicionesMes,
  asignacionesCompeticion,
  entrenadoresCompeticion,
  errorCompeticiones,
}: {
  esDirector: boolean;
  semana: string;
  semanaAnterior: string;
  semanaSiguiente: string;
  puedeAvanzar: boolean;
  grupos: Grupo[];
  entrenadores: Entrenador[];
  asignacionesIniciales: Asignacion[];
  tarifas: Tarifa[];
  mesesCorte: MesCorte[];
  competicionesMes: Competicion[];
  asignacionesCompeticion: AsignacionCompeticion[];
  entrenadoresCompeticion: Entrenador[];
  errorCompeticiones: string | null;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  // Quién va a qué competición (del mes entero; la semana se filtra por
  // fecha). Se actualiza al momento al pulsar y se revierte si falla.
  const [compAsignado, setCompAsignado] = useState<AsignacionCompeticion[]>(asignacionesCompeticion);
  const [errorComp, setErrorComp] = useState<string | null>(null);

  function toggleCompeticion(competicionId: number, entrenadorId: string) {
    const yaVa = compAsignado.some(
      (a) => a.competicion_id === competicionId && a.entrenador_id === entrenadorId,
    );
    setErrorComp(null);
    const quitar = (lista: AsignacionCompeticion[]) =>
      lista.filter((a) => !(a.competicion_id === competicionId && a.entrenador_id === entrenadorId));
    const poner = (lista: AsignacionCompeticion[]) => [
      ...quitar(lista),
      { competicion_id: competicionId, entrenador_id: entrenadorId },
    ];
    setCompAsignado((prev) => (yaVa ? quitar(prev) : poner(prev)));
    startTransition(async () => {
      const resultado = await setCompeticionEntrenador(competicionId, entrenadorId, !yaVa);
      if ("error" in resultado) {
        setCompAsignado((prev) => (yaVa ? poner(prev) : quitar(prev)));
        setErrorComp(resultado.error);
      }
    });
  }

  // Competiciones cuya fecha cae en esta semana (lunes a domingo).
  const finSemana = (() => {
    const [y, m, d] = semana.split("-").map(Number);
    const f = new Date(y, m - 1, d + 6);
    return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
  })();
  const competicionesSemana = competicionesMes.filter(
    (c) => c.fecha != null && c.fecha >= semana && c.fecha <= finSemana,
  );
  const idsSemana = new Set(competicionesSemana.map((c) => c.id));
  const compAsignadoSemana = compAsignado.filter((a) => idsSemana.has(a.competicion_id));
  const [copiando, setCopiando] = useState(false);
  const [avisoCopia, setAvisoCopia] = useState<string | null>(null);
  const [enviandoEmail, setEnviandoEmail] = useState(false);
  const [confirmarEmail, setConfirmarEmail] = useState(false);
  const [avisoEmail, setAvisoEmail] = useState<{ texto: string; error: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asignado, setAsignado] = useState<Set<string>>(
    () => new Set(asignacionesIniciales.map((a) => key(a.grupo_id, a.entrenador_id))),
  );
  // Mientras un clic todavía se está guardando, se bloquea ese mismo botón
  // (no toda la pantalla) para que un segundo clic rápido antes de que
  // responda el servidor no lo alterne dos veces y acabe sin guardarse.
  const [guardando, setGuardando] = useState<Set<string>>(new Set());
  // Confirmación visual: cuando el servidor confirma el guardado, el botón
  // muestra un check verde un momento y luego desaparece solo.
  const [recienGuardado, setRecienGuardado] = useState<Set<string>>(new Set());
  // Error de guardado dentro de la tarjeta del grupo afectado: arriba del
  // todo no se veía si estabas más abajo en la lista.
  const [errorGrupo, setErrorGrupo] = useState<{ grupoId: number; mensaje: string } | null>(null);

  function toggle(grupoId: number, entrenadorId: string) {
    const k = key(grupoId, entrenadorId);
    if (guardando.has(k)) return;
    const yaAsignado = asignado.has(k);
    setError(null);
    setErrorGrupo(null);
    setGuardando((prev) => new Set(prev).add(k));
    setAsignado((prev) => {
      const next = new Set(prev);
      if (yaAsignado) next.delete(k);
      else next.add(k);
      return next;
    });
    startTransition(async () => {
      const resultado = await setAsignacion(semana, grupoId, entrenadorId, !yaAsignado);
      if ("error" in resultado) {
        setAsignado((prev) => {
          const next = new Set(prev);
          if (yaAsignado) next.add(k);
          else next.delete(k);
          return next;
        });
        setErrorGrupo({ grupoId, mensaje: resultado.error });
      } else {
        setRecienGuardado((prev) => new Set(prev).add(k));
        setTimeout(() => {
          setRecienGuardado((prev) => {
            const next = new Set(prev);
            next.delete(k);
            return next;
          });
        }, 1200);
      }
      setGuardando((prev) => {
        const next = new Set(prev);
        next.delete(k);
        return next;
      });
    });
  }

  async function enviarEmail() {
    setEnviandoEmail(true);
    setAvisoEmail(null);
    const resultado = await enviarRepartoPorEmail(semana);
    setEnviandoEmail(false);
    setConfirmarEmail(false);
    if ("error" in resultado) setAvisoEmail({ texto: resultado.error, error: true });
    else
      setAvisoEmail({
        texto: `Reparto enviado por correo a ${resultado.enviados} ${resultado.enviados === 1 ? "persona" : "personas"}.`,
        error: false,
      });
  }

  async function copiarAnterior() {
    setCopiando(true);
    setAvisoCopia(null);
    setError(null);
    const resultado = await copiarSemanaAnterior(semana, semanaAnterior);
    if ("error" in resultado) {
      setError(resultado.error);
    } else if (!resultado.copiado) {
      setAvisoCopia("La semana anterior no tiene reparto guardado, así que no se ha tocado nada.");
    } else {
      router.refresh();
    }
    setCopiando(false);
  }

  const sinEntrenador = grupos.filter(
    (g) => !entrenadores.some((e) => asignado.has(key(g.id, e.id))),
  );

  const sinEquipo = entrenadores.length === 0;

  // Los grupos se muestran por día de la semana (Lunes → Domingo), y
  // dentro de cada día por hora. El deporte va como etiqueta en cada
  // grupo, no como sección.
  const gruposOrdenados = [...grupos].sort(ordenarGrupos);
  const porDia: { clave: number; label: string; grupos: Grupo[] }[] = [];
  for (const g of gruposOrdenados) {
    const clave = diaPrincipal(g);
    const nombreDia = g.dias.find((d) => (DIA_ORDEN[d] ?? 99) === clave) ?? "";
    const label = DIA_LABEL[nombreDia] ?? "Sin día fijo";
    const ultimo = porDia[porDia.length - 1];
    if (ultimo && ultimo.clave === clave) ultimo.grupos.push(g);
    else porDia.push({ clave, label, grupos: [g] });
  }

  return (
    <div>
      {sinEquipo && (
        <div className="bg-surf border border-signal/40 rounded-[10px] p-3.5 mb-4">
          <b className="block text-[15px] font-medium mb-1">
            Todavía no puedes repartir grupos
          </b>
          <p className="text-sm text-mute leading-relaxed">
            No hay ningún entrenador dado de alta en la aplicación. Cada
            entrenador tiene que entrar una vez con su correo o su cuenta de
            Google, y luego tú lo apruebas en{" "}
            <Link href="/equipo" className="text-signal underline">
              Equipo
            </Link>
            . A partir de ahí aparecerán aquí para asignarles grupos.
          </p>
        </div>
      )}

      <div className="flex items-center justify-between mb-3">
        <Link
          href={`/reparto?semana=${semanaAnterior}`}
          className="text-mute hover:text-chalk px-2 py-1"
          aria-label="Semana anterior"
        >
          ←
        </Link>
        <div className="font-display text-sm tracking-[.08em] uppercase text-mute">
          Semana del {formatSemana(semana)}
        </div>
        {puedeAvanzar ? (
          <Link
            href={`/reparto?semana=${semanaSiguiente}`}
            className="text-mute hover:text-chalk px-2 py-1"
            aria-label="Semana siguiente"
          >
            →
          </Link>
        ) : (
          <span
            className="text-edge px-2 py-1 select-none"
            aria-hidden="true"
            title="El reparto de la semana que viene se abre el sábado anterior"
          >
            →
          </span>
        )}
      </div>
      {!puedeAvanzar && !esDirector && (
        <p className="text-mute text-[12px] text-center -mt-1.5 mb-3">
          El reparto de la semana siguiente se abre el sábado anterior.
        </p>
      )}

      {esDirector && (
        <>
          <button
            onClick={copiarAnterior}
            disabled={copiando}
            className="w-full bg-transparent border border-edge text-chalk rounded-[9px] py-2.5 font-display text-sm tracking-[.05em] uppercase cursor-pointer mb-4 disabled:opacity-60"
          >
            {copiando ? "Copiando…" : "Copiar reparto de la semana anterior"}
          </button>
          {avisoCopia && <p className="text-mute text-[13px] -mt-2.5 mb-4">{avisoCopia}</p>}
          {confirmarEmail ? (
            <div className="flex gap-2 mb-4">
              <button
                onClick={enviarEmail}
                disabled={enviandoEmail}
                className="flex-1 bg-signal text-[#160800] rounded-[9px] py-2.5 font-display text-sm tracking-[.05em] uppercase font-semibold cursor-pointer disabled:opacity-60"
              >
                {enviandoEmail ? "Enviando…" : "Sí, enviar ahora"}
              </button>
              <button
                onClick={() => setConfirmarEmail(false)}
                disabled={enviandoEmail}
                className="flex-1 bg-transparent border border-edge text-chalk rounded-[9px] py-2.5 font-display text-sm tracking-[.05em] uppercase cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmarEmail(true)}
              className="w-full bg-transparent border border-edge text-chalk rounded-[9px] py-2.5 font-display text-sm tracking-[.05em] uppercase cursor-pointer mb-4"
            >
              Enviar este reparto por correo a los entrenadores
            </button>
          )}
          {avisoEmail && (
            <p className={`text-[13px] -mt-2.5 mb-4 ${avisoEmail.error ? "text-run" : "text-ok"}`}>
              {avisoEmail.texto}
            </p>
          )}
          {error && <p className="text-run text-[13px] -mt-2.5 mb-4">{error}</p>}
        </>
      )}

      {!sinEquipo && sinEntrenador.length > 0 && (
        <div className="bg-surf border border-run/40 rounded-[10px] p-3 mb-4 space-y-1">
          {sinEntrenador.map((g) => (
            <p key={g.id} className="text-run text-[13px]">
              {g.nombre} se queda sin entrenador
            </p>
          ))}
        </div>
      )}

      {porDia.map((bloque) => (
        <div key={bloque.clave} className="mb-4">
          <h2 className="font-display text-[13px] tracking-[.12em] uppercase text-mute mb-2">
            {bloque.label}
          </h2>
          {bloque.grupos.map((g) => {
            const asignadosDelGrupo = entrenadores.filter((e) =>
              asignado.has(key(g.id, e.id)),
            );
            return (
              <article key={g.id} className="bg-surf border border-edge rounded-[10px] p-3.5 mb-2.5">
                <div className="flex items-center gap-2 mb-[3px] flex-wrap">
                  <h3 className="text-[16px] font-semibold">{g.nombre}</h3>
                  <span
                    className={`px-[7px] py-[2px] rounded-[5px] text-[11px] font-display tracking-[.06em] uppercase ${
                      DISCIPLINA_TAG[g.disciplina] ?? "bg-edge text-chalk"
                    }`}
                  >
                    {DISCIPLINA_LABEL[g.disciplina] ?? g.disciplina}
                  </span>
                </div>
                <div className="text-xs text-mute mb-2.5">
                  {g.dias.join(" y ")} ·{" "}
                  {g.hora_inicio && g.hora_fin
                    ? `${g.hora_inicio.slice(0, 5)}–${g.hora_fin.slice(0, 5)}`
                    : "horario variable"}
                </div>
                <div className="flex flex-wrap gap-[7px]">
                  {!esDirector ? (
                    // Solo lectura: el entrenador ve solo quién va a este
                    // grupo (para la logística), no la lista entera.
                    asignadosDelGrupo.length > 0 ? (
                      asignadosDelGrupo.map((e) => (
                        <span
                          key={e.id}
                          className="min-h-[44px] px-4 rounded-full border text-[14px] flex items-center select-none bg-signal text-[#160800] border-signal font-semibold"
                        >
                          {e.nombre}
                        </span>
                      ))
                    ) : (
                      <span className="text-[13px] text-mute italic py-2">
                        Sin entrenador asignado
                      </span>
                    )
                  ) : (
                    entrenadores.map((e) => {
                      const k = key(g.id, e.id);
                      const activo = asignado.has(k);
                      const pendiente = guardando.has(k);
                      const guardado = recienGuardado.has(k);
                      return (
                        <button
                          key={e.id}
                          onClick={() => toggle(g.id, e.id)}
                          disabled={pendiente}
                          aria-pressed={activo}
                          className={`min-h-[44px] px-4 rounded-full border text-[14px] cursor-pointer select-none disabled:cursor-wait flex items-center gap-1.5 ${
                            activo
                              ? "bg-signal text-[#160800] border-signal font-semibold"
                              : "bg-deep text-mute border-edge"
                          } ${pendiente ? "opacity-60" : ""}`}
                        >
                          {e.nombre}
                          {pendiente && <span aria-hidden="true">…</span>}
                          {guardado && (
                            <span className="text-ok" aria-label="Guardado">
                              ✓
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
                {errorGrupo?.grupoId === g.id && (
                  <p className="text-run text-[13px] mt-2">{errorGrupo.mensaje}</p>
                )}
              </article>
            );
          })}
        </div>
      ))}

      {esDirector && (
        <CompeticionesSemana
          competiciones={competicionesSemana}
          quienes={entrenadoresCompeticion}
          asignado={compAsignado}
          error={errorComp ?? errorCompeticiones}
          sinMigrar={errorCompeticiones != null}
          onToggle={toggleCompeticion}
        />
      )}

      {esDirector && (
        <CosteSemanal
          grupos={grupos}
          entrenadores={entrenadores}
          asignado={asignado}
          tarifas={tarifas}
          costeCompeticion={costeCompeticiones(compAsignadoSemana)}
        />
      )}
      {esDirector &&
        mesesCorte.map((mes) => {
          // Solo las competiciones con fecha dentro de ese mes.
          const delMes = new Set(
            competicionesMes
              .filter((c) => c.fecha != null && c.fecha >= mes.inicio && c.fecha <= mes.fin)
              .map((c) => c.id),
          );
          return (
            <CosteMensual
              key={mes.inicio}
              grupos={grupos}
              entrenadores={entrenadores}
              tarifas={tarifas}
              mes={mes}
              costeCompeticion={costeCompeticiones(
                compAsignado.filter((a) => delMes.has(a.competicion_id)),
              )}
            />
          );
        })}
    </div>
  );
}

const fmtFechaCorta = (iso: string) => iso.split("-").reverse().slice(0, 2).join("/");

// Competiciones del calendario (Próximas competiciones) que caen en esta
// semana. Solo Sonia, Celia, Héctor y Toni pueden aparecer, y cada uno que
// vaya cobra 80 € por competición, que se suman al coste de la semana.
function CompeticionesSemana({
  competiciones,
  quienes,
  asignado,
  error,
  sinMigrar,
  onToggle,
}: {
  competiciones: Competicion[];
  quienes: Entrenador[];
  asignado: AsignacionCompeticion[];
  error: string | null;
  sinMigrar: boolean;
  onToggle: (competicionId: number, entrenadorId: string) => void;
}) {
  if (sinMigrar) {
    return (
      <div className="mt-4 bg-surf border border-run/40 rounded-[10px] p-3.5">
        <b className="block text-[15px] font-medium mb-1 text-run">
          No se han podido cargar las competiciones
        </b>
        <p className="text-sm text-mute leading-relaxed">
          Puede que falte ejecutar docs/migracion_competiciones_entrenadores.sql en Supabase.
          Detalle técnico: {error}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <h2 className="font-display text-[14px] tracking-[.14em] uppercase text-mute mb-2.5">
        Competiciones de la semana
      </h2>
      {competiciones.length === 0 ? (
        <p className="text-mute text-sm">
          No hay ninguna competición del Circuito Escolar esta semana. Se añaden en
          Competiciones → Próximas, marcadas como escolares.
        </p>
      ) : (
        competiciones.map((c) => (
          <article key={c.id} className="bg-surf border border-edge rounded-[10px] p-3.5 mb-2.5">
            <div className="flex items-baseline justify-between gap-2 mb-2.5">
              <b className="text-[15px] font-medium">{c.nombre}</b>
              {c.fecha && <span className="text-xs text-mute shrink-0">{fmtFechaCorta(c.fecha)}</span>}
            </div>
            <div className="flex flex-wrap gap-2">
              {quienes.map((e) => {
                const va = asignado.some((a) => a.competicion_id === c.id && a.entrenador_id === e.id);
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => onToggle(c.id, e.id)}
                    aria-pressed={va}
                    className={`min-h-[44px] px-4 rounded-full border text-[14px] cursor-pointer select-none ${
                      va
                        ? "bg-signal text-[#160800] border-signal font-semibold"
                        : "bg-deep text-mute border-edge"
                    }`}
                  >
                    {e.nombre}
                    {va && <span className="font-normal"> · {EUROS_COMPETICION} €</span>}
                  </button>
                );
              })}
            </div>
          </article>
        ))
      )}
      {error && <p className="text-run text-[13px] mt-1">{error}</p>}
    </div>
  );
}

// Corte acumulado de un mes (del día 1 al último) de los que toca la semana
// que se está viendo, justo debajo del coste semanal — mismo cálculo que usa /pagos
// (calcularFilas, en src/lib/costes.ts) para que los dos coincidan
// siempre. Solo se pide/renderiza para el director (ver page.tsx).
function CosteMensual({
  grupos,
  entrenadores,
  tarifas,
  mes,
  costeCompeticion,
}: {
  grupos: Grupo[];
  entrenadores: Entrenador[];
  tarifas: Tarifa[];
  mes: MesCorte;
  costeCompeticion: Record<string, number>;
}) {
  const costeMes: Record<string, number> = {};
  let huboIncompletos = false;
  for (const { semana, asignaciones } of mes.semanas) {
    const gruposDelMes = gruposEntreFechas(grupos, semana, mes.inicio, mes.fin);
    for (const f of calcularFilas(gruposDelMes, entrenadores, asignaciones, tarifas)) {
      if (f.coste === 0 && f.completo) continue;
      costeMes[f.entrenador.id] = (costeMes[f.entrenador.id] ?? 0) + f.coste;
      if (!f.completo) huboIncompletos = true;
    }
  }
  for (const [id, euros] of Object.entries(costeCompeticion)) {
    costeMes[id] = (costeMes[id] ?? 0) + euros;
  }

  const filas = entrenadores
    .filter((e) => (costeMes[e.id] ?? 0) > 0)
    .map((e) => ({ entrenador: e.nombre, coste: costeMes[e.id] ?? 0 }));
  const totalMes = filas.reduce((s, f) => s + f.coste, 0);

  if (filas.length === 0) return null;

  const [anio, numMes] = mes.inicio.split("-").map(Number);
  const nombreMes = new Date(anio, numMes - 1, 1).toLocaleDateString("es-ES", { month: "long" });
  const ultimoDia = Number(mes.fin.split("-")[2]);

  return (
    <div className="mt-4">
      <h2 className="font-display text-[14px] tracking-[.14em] uppercase text-mute mb-2.5">
        Corte de {nombreMes} (del 1 al {ultimoDia})
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr>
              <th className="text-left font-display text-xs tracking-[.1em] uppercase text-mute border-b border-edge py-[7px] px-1.5">
                Entrenador
              </th>
              <th className="text-right font-display text-xs tracking-[.1em] uppercase text-mute border-b border-edge py-[7px] px-1.5">
                Coste
              </th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.entrenador}>
                <td className="py-[9px] px-1.5 border-b border-edge/50">{f.entrenador}</td>
                <td className="font-display text-right py-[9px] px-1.5 border-b border-edge/50">
                  {f.coste.toFixed(2)} €
                </td>
              </tr>
            ))}
            <tr>
              <td className="py-[9px] px-1.5 font-semibold">Total mes</td>
              <td className="font-display text-right py-[9px] px-1.5 font-semibold">
                {totalMes.toFixed(2)} €{huboIncompletos && "*"}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs text-mute mt-2">
        Entrenamientos con reparto guardado del día 1 al {ultimoDia} (las semanas a caballo
        entre dos meses se parten por fecha), más las competiciones de esos días.
        {huboIncompletos && " * Algún grupo sin tarifa o sin horario (en las disciplinas que se pagan por hora) no entra en el cálculo."}
      </p>
    </div>
  );
}

function CosteSemanal({
  grupos,
  entrenadores,
  asignado,
  tarifas,
  costeCompeticion,
}: {
  grupos: Grupo[];
  entrenadores: Entrenador[];
  asignado: Set<string>;
  tarifas: Tarifa[];
  costeCompeticion: Record<string, number>;
}) {
  // Misma función que usan /pagos y el Corte del mes de aquí abajo, para
  // que las tres pantallas calculen siempre exactamente igual (incluida
  // la regla de "misma hora, un solo entrenamiento").
  const asignaciones = grupos.flatMap((g) =>
    entrenadores.filter((e) => asignado.has(key(g.id, e.id))).map((e) => ({ grupo_id: g.id, entrenador_id: e.id })),
  );
  const filas = calcularFilas(grupos, entrenadores, asignaciones, tarifas)
    .map((f) => ({
      entrenador: f.entrenador.nombre,
      horas: Object.values(f.porDisciplina).reduce((s, h) => s + h, 0),
      // Incluye lo que cobra por ir a competiciones esta semana.
      coste: f.coste + (costeCompeticion[f.entrenador.id] ?? 0),
      completo: f.completo,
    }))
    .filter((f) => f.horas > 0 || f.coste > 0);

  const huboIncompletos = filas.some((f) => !f.completo);
  const totalHoras = filas.reduce((s, f) => s + f.horas, 0);
  const totalCoste = filas.reduce((s, f) => s + f.coste, 0);

  if (filas.length === 0) return null;

  return (
    <div className="mt-2">
      <h2 className="font-display text-[14px] tracking-[.14em] uppercase text-mute mb-2.5">
        Coste semanal
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr>
              <th className="text-left font-display text-xs tracking-[.1em] uppercase text-mute border-b border-edge py-[7px] px-1.5">
                Entrenador
              </th>
              <th className="text-right font-display text-xs tracking-[.1em] uppercase text-mute border-b border-edge py-[7px] px-1.5">
                Horas
              </th>
              <th className="text-right font-display text-xs tracking-[.1em] uppercase text-mute border-b border-edge py-[7px] px-1.5">
                Coste
              </th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.entrenador}>
                <td className="py-[9px] px-1.5 border-b border-edge/50">{f.entrenador}</td>
                <td className="font-display text-right py-[9px] px-1.5 border-b border-edge/50">
                  {f.horas}
                  {!f.completo && "*"}
                </td>
                <td className="font-display text-right py-[9px] px-1.5 border-b border-edge/50">
                  {f.coste.toFixed(2)} €{!f.completo && "*"}
                </td>
              </tr>
            ))}
            <tr>
              <td className="py-[9px] px-1.5 font-semibold">Total</td>
              <td className="font-display text-right py-[9px] px-1.5 font-semibold">{totalHoras}</td>
              <td className="font-display text-right py-[9px] px-1.5 font-semibold">
                {totalCoste.toFixed(2)} €
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {huboIncompletos && (
        <p className="text-xs text-mute mt-2">
          * Algún grupo de este entrenador no tiene tarifa, o se paga por hora y no tiene horario
          fijo, así que no entra en el cálculo hasta que se sepa.
        </p>
      )}
    </div>
  );
}
