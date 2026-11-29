"use server";

import { createClient } from "@/lib/supabase/server";
import { CUADERNOS, type CuadernoId } from "@/lib/cuadernos";

type Resultado = { error: string } | { ok: true };
type DirectorCheck =
  | {
      ok: true;
      supabase: Awaited<ReturnType<typeof createClient>>;
      userId: string;
      cuaderno: (typeof CUADERNOS)[CuadernoId];
    }
  | { ok: false; error: string };

// Nunca lanza: Next.js oculta el mensaje de un `throw` en producción.
async function requireDirector(id: CuadernoId): Promise<DirectorCheck> {
  // El id llega del navegador: solo valen los cuadernos de la lista.
  if (!Object.hasOwn(CUADERNOS, id)) return { ok: false, error: "Apartado desconocido" };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "No autenticado" };
  const { data: perfil } = await supabase.from("perfiles").select("rol").eq("id", user.id).single();
  if (!perfil || perfil.rol !== "director") {
    return { ok: false, error: "Solo el director puede hacer esto" };
  }
  return { ok: true, supabase, userId: user.id, cuaderno: CUADERNOS[id] };
}

// El archivo (si lo hay) ya lo ha subido el navegador al almacén; aquí solo se
// guarda la entrada. (Subirlo por aquí chocaría con el límite de tamaño de las
// funciones de Vercel.)
export async function crearItem(
  id: CuadernoId,
  input: {
    categoria: string;
    titulo: string;
    nota: string;
    enlace: string;
    esTarea: boolean;
    archivoRuta: string | null;
    archivoNombre: string | null;
  }
): Promise<Resultado> {
  const r = await requireDirector(id);
  if (!r.ok) return { error: r.error };
  const titulo = input.titulo.trim();
  if (!titulo) return { error: "Falta el título" };
  let enlace = input.enlace.trim();
  if (enlace && !/^https?:\/\//i.test(enlace)) enlace = `https://${enlace}`;

  const { error } = await r.supabase.from(r.cuaderno.tabla).insert({
    categoria: input.categoria,
    titulo,
    nota: input.nota.trim() || null,
    enlace: enlace || null,
    es_tarea: input.esTarea,
    archivo_ruta: input.archivoRuta,
    archivo_nombre: input.archivoNombre,
    creado_por: r.userId,
  });
  if (error) return { error: error.message };
  return { ok: true };
}

export async function marcarHecho(id: CuadernoId, item: number, hecho: boolean): Promise<Resultado> {
  const r = await requireDirector(id);
  if (!r.ok) return { error: r.error };
  const { error } = await r.supabase.from(r.cuaderno.tabla).update({ hecho }).eq("id", item);
  if (error) return { error: error.message };
  return { ok: true };
}

export async function borrarItem(id: CuadernoId, item: number): Promise<Resultado> {
  const r = await requireDirector(id);
  if (!r.ok) return { error: r.error };
  const { data: fila } = await r.supabase
    .from(r.cuaderno.tabla)
    .select("archivo_ruta")
    .eq("id", item)
    .maybeSingle();
  const { error } = await r.supabase.from(r.cuaderno.tabla).delete().eq("id", item);
  if (error) return { error: error.message };
  // El archivo se borra después: si fallara, queda un archivo suelto pero no
  // una entrada que apunte a algo que no existe.
  if (fila?.archivo_ruta) {
    await r.supabase.storage.from(r.cuaderno.bucket).remove([fila.archivo_ruta]);
  }
  return { ok: true };
}
