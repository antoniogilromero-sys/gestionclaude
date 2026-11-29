// Cálculo de coste de entrenadores, compartido entre /reparto y /pagos
// para que las dos pantallas usen siempre la misma tarifa y las mismas
// horas — si algún día cambia una tarifa general, se cambia aquí una vez.
import { parseLocalDate, toISODateLocal } from "@/lib/date";

// Sin excepción propia en tarifas_entrenador, se paga esto: por HORA en
// natación, carrera y fuerza (fuerza a 15 €/h confirmado por Antón, no salía
// de ningún cálculo), y por ENTRENAMIENTO en ciclismo (ver
// DISCIPLINAS_POR_SESION). Una tarifa PROPIA en tarifas_entrenador (la
// columna euros_hora) sigue siendo por hora, también en ciclismo.
export const TARIFA_GENERAL: Record<string, number> = {
  natacion: 15,
  carrera: 15,
  ciclismo: 20,
  fuerza: 15,
};

// Antón aclaró (octubre 2026) que ciclismo son 20 € por entrenamiento, no
// por hora: una salida cuesta lo mismo dure 1 h o 2 h. Por eso el coste de
// estas disciplinas no multiplica por las horas, y una sesión sin horario
// fijo (ej. Ciclismo Carretera del domingo) sí cobra, cosa que antes
// quedaba fuera del cálculo con el asterisco. Excepción: Celia, que cobra
// el ciclismo a otra tarifa (propia, por hora).
export const DISCIPLINAS_POR_SESION = new Set(["ciclismo"]);

// Lo que cobra cada entrenador por ir a una competición del calendario.
// Solo Sonia, Celia, Héctor y Toni pueden aparecer (ver la función
// entrenadores_competicion en docs/migracion_competiciones_entrenadores.sql).
export const EUROS_COMPETICION = 80;

export type AsignacionCompeticion = { competicion_id: number; entrenador_id: string };

// Euros por entrenador a partir de quién va a qué competición.
export function costeCompeticiones(
  asignaciones: AsignacionCompeticion[],
): Record<string, number> {
  const coste: Record<string, number> = {};
  for (const a of asignaciones) {
    coste[a.entrenador_id] = (coste[a.entrenador_id] ?? 0) + EUROS_COMPETICION;
  }
  return coste;
}

export type Grupo = {
  id: number;
  nombre: string;
  disciplina: string;
  dias: string[];
  hora_inicio: string | null;
  hora_fin: string | null;
  orden?: number | null;
};

export type Tarifa = { entrenador_id: string; disciplina: string; euros_hora: number };

// Grupos que se pagan a 0€/hora para quien sea que los cubra, sin
// excepción de entrenador — no es una tarifa general ni una tarifa por
// entrenador, es una tarifa por GRUPO concreto. Comparación en minúsculas
// para no depender de que el nombre esté escrito con las mayúsculas
// exactas en la base de datos.
//
// Está VACÍO a propósito desde noviembre 2026. Antes tenía "martes
// avanzado 19h" y "jueves avanzado 19h", que era la forma de no pagar
// dos veces el mismo entrenamiento (Medio y Avanzado de las 19h son un
// solo entreno, con dos grupos de nadadores distintos, que da casi
// siempre el mismo entrenador). Pero esa regla dejaba a 0€ a quien solo
// tuviera marcado el Avanzado (le pasó a Celia: 4 horas sin cobrar). Ahora
// "un solo entreno" lo garantiza calcularFilas, que cuenta una sola vez
// cada franja (mismo día y misma hora) por entrenador, así que ya no hace
// falta dejar ningún grupo a 0€.
const GRUPOS_SIN_PAGO = new Set<string>();

// Parejas de grupos que son UN solo entreno a efectos de pago: Medio y
// Avanzado de las 19h, martes y jueves (dos grupos de nadadores distintos,
// pero un solo entrenamiento que da generalmente una persona). Se paga una
// vez: a quien tenga marcado el Medio y, si nadie lo tiene, a quien tenga
// marcado el Avanzado. Si dos entrenadores distintos tienen uno cada uno,
// cobra solo el del Medio. En el reparto los dos grupos siguen separados.
const PARES_UN_SOLO_ENTRENO = [
  { principal: "martes medio 19h", secundario: "martes avanzado 19h" },
  { principal: "jueves medio 19h", secundario: "jueves avanzado 19h" },
];

// Excepción más amplia que GRUPOS_SIN_PAGO: aquí no es "este grupo no
// se paga a nadie", es "a esta persona no se le paga NINGÚN grupo que
// dé en este día" — otro entrenador que cubra el mismo grupo ese mismo
// día sí cobra lo normal. Pedido por Antón: Diego Gil Gordillo no cobra
// ningún lunes, sea cual sea el grupo (empezó siendo solo Atletismo
// 1A/1B, pero pidió ampliarlo a "todo lo del lunes").
const ENTRENADOR_DIA_SIN_PAGO = [{ entrenador: "diego gil gordillo", dia: "lunes" }];

export function tarifaDe(
  entrenadorId: string,
  disciplina: string,
  tarifas: Tarifa[],
  nombreGrupo?: string,
  nombreEntrenador?: string,
  diasGrupo?: string[],
) {
  // Colapsa espacios de más además de mayúsculas — "Diego Gil  Gordillo"
  // (con doble espacio, que es justo el fallo que ya dio problemas en
  // Deportistas) tiene que seguir encajando con "Diego Gil Gordillo".
  const normaliza = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  const grupoClave = nombreGrupo ? normaliza(nombreGrupo) : undefined;
  const entrenadorClave = nombreEntrenador ? normaliza(nombreEntrenador) : undefined;
  const diasClave = (diasGrupo ?? []).map((d) => normaliza(d));

  if (grupoClave && GRUPOS_SIN_PAGO.has(grupoClave)) return 0;
  if (
    entrenadorClave &&
    diasClave.some((d) =>
      ENTRENADOR_DIA_SIN_PAGO.some((x) => x.entrenador === entrenadorClave && x.dia === d),
    )
  ) {
    return 0;
  }

  const propia = tarifas.find(
    (t) => t.entrenador_id === entrenadorId && t.disciplina === disciplina,
  );
  if (propia) return propia.euros_hora;
  return TARIFA_GENERAL[disciplina] ?? null;
}

// Duración de una sola sesión (una franja horaria concreta), en horas. Un
// grupo sin horario fijo (ej. Ciclismo Carretera del domingo) devuelve
// null: no se puede calcular su coste hasta que tenga horas.
function duracionHoras(horaInicio: string | null, horaFin: string | null): number | null {
  if (!horaInicio || !horaFin) return null;
  const [h1, m1] = horaInicio.split(":").map(Number);
  const [h2, m2] = horaFin.split(":").map(Number);
  return (h2 * 60 + m2 - (h1 * 60 + m1)) / 60;
}

export const DISCIPLINA_LABEL: Record<string, string> = {
  natacion: "Natación",
  carrera: "Carrera",
  ciclismo: "Ciclismo",
  fuerza: "Fuerza",
};

export const DISCIPLINA_TAG: Record<string, string> = {
  natacion: "bg-swim/15 text-swim",
  carrera: "bg-run/15 text-run",
  ciclismo: "bg-bike/15 text-bike",
  fuerza: "bg-signal/15 text-signal",
};

export type Asignacion = { grupo_id: number; entrenador_id: string };
export type EntrenadorConNombre = { id: string; nombre: string };

// Posición de cada día dentro de la semana, contando desde el lunes (sin
// acentos: así se guardan en grupos.dias, y por si alguno llega con ellos).
const DIA_DESDE_LUNES: Record<string, number> = {
  lunes: 0,
  martes: 1,
  miercoles: 2,
  jueves: 3,
  viernes: 4,
  sabado: 5,
  domingo: 6,
};

// Deja a cada grupo solo con los días que, en la semana que empieza en
// `lunes`, caen entre `desde` y `hasta` (fechas AAAA-MM-DD, incluidas).
//
// Es lo que hace que el coste MENSUAL vaya del día 1 al 30/31 exactos
// (pedido de Antón, noviembre 2026): una semana a caballo entre dos meses
// reparte cada entrenamiento al mes de su fecha. Antes la semana entera iba
// al mes de su lunes. El coste SEMANAL sigue siendo de lunes a domingo.
export function gruposEntreFechas(
  grupos: Grupo[],
  lunes: string,
  desde: string,
  hasta: string,
): Grupo[] {
  return grupos.map((g) => ({
    ...g,
    dias: g.dias.filter((dia) => {
      const clave = dia.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
      const fecha = parseLocalDate(lunes);
      fecha.setDate(fecha.getDate() + (DIA_DESDE_LUNES[clave] ?? 0));
      const iso = toISODateLocal(fecha);
      return iso >= desde && iso <= hasta;
    }),
  }));
}

// Para un conjunto de asignaciones de UNA semana, cuánto le corresponde
// a cada entrenador — compartido entre /reparto y /pagos para que las
// dos pantallas calculen exactamente igual (misma tarifa, mismas horas,
// mismas excepciones de grupo/entrenador a 0€).
//
// Un entrenador puede tener asignados dos grupos distintos (ej. "Martes
// Avanzado 19h" y "Martes Medio 19h") que en la práctica son un único
// entrenamiento que él da a la vez a dos niveles — Antón confirmó
// explícitamente (septiembre 2026) que eso cuenta como UNA sola hora de
// trabajo, no dos. Por eso el cálculo no suma grupo a grupo: primero
// abre cada grupo en sus sesiones sueltas (una por día que entrena), y
// solo cuenta una vez cada franja horaria exacta (mismo día + misma
// hora de inicio y fin) en la que el entrenador tenga varios grupos a
// la vez. Si dos grupos coinciden en día pero NO en horario (ej. uno a
// las 19h y otro a las 20h), siguen contando como dos entrenamientos
// distintos.
export function calcularFilas(
  grupos: Grupo[],
  entrenadores: EntrenadorConNombre[],
  asignaciones: Asignacion[],
  tarifas: Tarifa[],
) {
  // Para cada pareja Medio/Avanzado de las 19h: quién tiene marcado el
  // grupo principal (Medio) esa semana. Si otro entrenador ya lo tiene,
  // el Avanzado de quien no tenga el Medio no se vuelve a pagar.
  const normaliza = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  const paresResueltos = PARES_UN_SOLO_ENTRENO.map((p) => {
    const principal = grupos.find((g) => normaliza(g.nombre) === p.principal);
    const secundario = grupos.find((g) => normaliza(g.nombre) === p.secundario);
    return {
      secundarioId: secundario?.id,
      entrenadoresPrincipal: new Set(
        principal
          ? asignaciones.filter((a) => a.grupo_id === principal.id).map((a) => a.entrenador_id)
          : [],
      ),
    };
  });

  return entrenadores.map((e) => {
    const gruposDe = grupos.filter((g) =>
      asignaciones.some((a) => a.grupo_id === g.id && a.entrenador_id === e.id),
    );

    type Sesion = {
      disciplina: string;
      horas: number | null;
      // Lo que se paga por esta sesión; null si no se puede calcular
      // (sin tarifa, o por horas y sin horario fijo).
      coste: number | null;
    };
    const sesionesPorFranja = new Map<string, Sesion[]>();
    for (const g of gruposDe) {
      const horas = duracionHoras(g.hora_inicio, g.hora_fin);
      // Solo la tarifa GENERAL de ciclismo es por entrenamiento. Quien
      // tiene tarifa propia en tarifas_entrenador (Celia, que cobra el
      // ciclismo a otra tarifa) sigue cobrando por horas como siempre.
      const tienePropia = tarifas.some(
        (t) => t.entrenador_id === e.id && t.disciplina === g.disciplina,
      );
      const porSesion = DISCIPLINAS_POR_SESION.has(g.disciplina) && !tienePropia;
      // Avanzado de las 19h de quien NO tiene el Medio, cuando el Medio ya
      // lo tiene otro entrenador: ese entreno ya se paga a la otra persona.
      const yaPagadoAOtro = paresResueltos.some(
        (p) =>
          p.secundarioId === g.id &&
          !p.entrenadoresPrincipal.has(e.id) &&
          p.entrenadoresPrincipal.size > 0,
      );
      for (const dia of g.dias) {
        // La tarifa se calcula día a día (no para todo el grupo de
        // golpe): un grupo que diera lunes Y otro día no debería perder
        // el cobro entero solo porque el lunes esté exento.
        const tarifa = tarifaDe(e.id, g.disciplina, tarifas, g.nombre, e.nombre, [dia]);
        const coste = yaPagadoAOtro
          ? 0
          : tarifa == null
            ? null
            : porSesion
              ? tarifa
              : horas == null
                ? null
                : horas * tarifa;
        const clave = `${dia}|${g.hora_inicio ?? ""}|${g.hora_fin ?? ""}`;
        const lista = sesionesPorFranja.get(clave) ?? [];
        lista.push({ disciplina: g.disciplina, horas, coste });
        sesionesPorFranja.set(clave, lista);
      }
    }

    const porDisciplina: Record<string, number> = {};
    let coste = 0;
    let completo = true;
    for (const sesiones of sesionesPorFranja.values()) {
      const validas = sesiones.filter(
        (s): s is Sesion & { coste: number } => s.coste != null,
      );
      if (validas.length === 0) {
        completo = false;
        continue;
      }
      // De varios grupos a la misma hora, se paga solo uno (el de mayor
      // coste, para no perder nunca un cobro por casualidad del orden).
      const elegida = validas.reduce((mejor, s) => (s.coste > mejor.coste ? s : mejor));
      // Las horas son informativas (columna HORAS): una sesión por
      // entrenamiento sin horario fijo cobra, pero suma 0 horas.
      porDisciplina[elegida.disciplina] = (porDisciplina[elegida.disciplina] ?? 0) + (elegida.horas ?? 0);
      coste += elegida.coste;
    }
    return { entrenador: e, porDisciplina, coste, completo };
  });
}
