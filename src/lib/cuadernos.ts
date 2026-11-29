// "Cuadernos" de Administración: apartados donde el director va guardando
// archivos, enlaces, notas y tareas. Todos comparten pantalla y acciones
// (src/components/cuaderno); aquí solo cambia dónde se guarda cada uno.

export const CUADERNOS = {
  duatlon: {
    ruta: "/duatlon",
    titulo: "Organización Duatlón",
    tabla: "duatlon_items",
    bucket: "duatlon",
    migracion: "docs/migracion_duatlon_organizacion.sql",
    ejemplo: "Plano de zonas, presupuesto ambulancia…",
    categorias: [
      "Permisos y Ayuntamiento",
      "Federación",
      "Circuitos",
      "Material",
      "Voluntarios",
      "Patrocinadores",
      "Presupuesto",
      "Comunicación",
      "Otros",
    ],
  },
  "liga-clubes": {
    ruta: "/liga-clubes",
    titulo: "Liga de Clubes",
    tabla: "liga_clubes_items",
    bucket: "liga-clubes",
    migracion: "docs/migracion_liga_clubes.sql",
    ejemplo: "Reglamento, inscripción del equipo, clasificación…",
    categorias: [
      "Normativa y circulares",
      "Calendario",
      "Inscripciones y licencias",
      "Equipos y convocatorias",
      "Resultados y clasificaciones",
      "Viajes y logística",
      "Facturas y pagos",
      "Otros",
    ],
  },
} as const;

export type CuadernoId = keyof typeof CUADERNOS;
