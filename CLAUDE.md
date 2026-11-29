@AGENTS.md

# App C.D.E. Triatlón Alpedrete

Lee **`docs/QUE_CONSTRUIR.md`** entero antes de tocar nada: es el encargo y
recoge decisiones que costaron varias vueltas de conversación (permisos,
ventana de 7 días de resultados, no sustituir el Excel). No las rehagas sin
preguntar a Antón (director técnico del club, no programador — explícale
las consecuencias prácticas, no los términos técnicos).

- `docs/schema.sql` — esquema de Supabase (pegar en SQL Editor).
- `docs/migracion_*.sql` — ampliaciones posteriores del esquema, en orden.
  Antón las ejecuta a mano; **pregúntale si ya lo ha hecho** antes de dar por
  hecho que esas tablas o grupos existen en producción.
- `docs/COMO_ACTIVAR_GOOGLE.md` — pasos de Google Cloud + Supabase para
  encender el botón de "Entrar con Google" que ya está en `/login`.
- `docs/APP_CLUB_prototipo.html` — prototipo visual/de flujo con los 80
  deportistas reales. Los tokens de diseño (colores, tipografía) están
  replicados en `src/app/globals.css`.

Stack: Next.js (App Router) + Supabase + Vercel, planes gratuitos. Sin
funcionamiento offline. Sin datos personales (DNI, domicilio, teléfono) en la
app — solo nombre, categoría, grupo y rendimiento.

Export a Excel: usar `exceljs`, no `xlsx` (SheetJS) — esa librería tiene
vulnerabilidades de prototype pollution y ReDoS sin parche.

## Ampliación de alcance: análisis de deportistas

Más allá de `QUE_CONSTRUIR.md`, Antón quiere que el análisis de rendimiento sea
una línea de trabajo real del club a futuro, no solo el export a Excel. Por
eso existe `/analisis` (solo director): ficha individual con gráfico de
evolución por prueba, y comparativa de grupo. Usa Recharts. Sigue creciendo
este apartado con cuidado — es donde más valor a futuro tiene la app.

## Ampliación de alcance: carrera, ciclismo, tarifas y coste

El reparto semanal (`/reparto`) ya no es solo natación: incluye grupos de
carrera y ciclismo (ver `docs/migracion_reparto_entrenadores.sql`, que Antón
tiene que ejecutar en Supabase para que existan) y calcula el coste semanal
por entrenador según tarifas guardadas en `tarifas_entrenador` (tarifa
general por disciplina + excepciones por entrenador, ej. Celia cobra más).
Esto reemplaza el cálculo manual de `CUADRANTE_ENTRENADORES_26_27.xlsx`. El
grupo de ciclismo de carretera no tiene horario fijo
(`hora_inicio`/`hora_fin` a null): no rehagas eso pensando que es un dato
que falta rellenar, es intencional.

**El director es también uno de los entrenadores de la plantilla** (Toni,
`antoniogilromero@gmail.com`) — no son dos personas distintas.

**El ciclismo se paga por ENTRENAMIENTO, no por hora** (20 € la sesión,
aclarado por Antón en octubre 2026; natación, carrera y fuerza siguen a
15 €/h). Está en `DISCIPLINAS_POR_SESION` de `src/lib/costes.ts`. Excepción:
quien tenga tarifa propia de ciclismo en `tarifas_entrenador` (Celia) sigue
cobrando por horas con esa tarifa. Una sesión de ciclismo sin horario fijo
(Carretera del domingo) ahora sí cobra, aunque sume 0 horas en la columna.

**Competiciones que se cobran (80 €)**: en `/reparto`, bloque "Competiciones
de la semana" (solo director). Muestra las competiciones de Próximas
competiciones **marcadas como escolares (`es_escolar`)** cuya fecha cae en
esa semana — las demás no se cobran (aclarado por Antón); el director marca quién va, y
cada uno que va suma 80 € (`EUROS_COMPETICION` en `src/lib/costes.ts`) al
coste semanal, al corte del mes y a `/pagos` (columna Competiciones, y
dentro de "extras" en pagos reales). **Solo pueden aparecer Sonia, Celia,
Héctor y Toni** (pedido explícito de Antón): lo garantiza la función
`entrenadores_competicion()` (lista fija de 4 emails) y la acción
`setCompeticionEntrenador` lo vuelve a comprobar en el servidor. Tabla
`competicion_entrenador`, `docs/migracion_competiciones_entrenadores.sql`.
Antes esto se apuntaba a mano como pago extra "competiciones" en `/pagos`:
no duplicar.

## Cuadro de personal y datos de contacto

**Se quitó de `/reparto`** (agosto 2026): Antón nunca ejecutó
`docs/migracion_personal_temporada.sql` en producción, así que el bloque
daba error permanentemente ("no se ha podido cargar"), y pidió
explícitamente eliminarlo en vez de ejecutar la migración pendiente. Ya no
existe `CuadroPersonal` en `RepartoGrid.tsx` ni se piden `personal_temporada`
ni el cruce de `cuentasActivas` en `reparto/page.tsx`. El archivo de
migración se queda en `docs/` sin usar, por si algún día se retoma la idea
— no lo borres pensando que es basura, pero tampoco des por hecho que la
tabla existe en Supabase.

**Antón pidió meter también el número de cuenta bancaria y se le explicó
por qué no**: rompe la decisión ya cerrada de "sin datos personales
sensibles en la app". Aceptó guardar nombre/email/teléfono pero no IBAN.
Si vuelve a pedirlo, recordarle esta conversación antes de añadirlo.

## Ampliación de alcance: gestiones administrativas (facturas)

`/administracion` (solo director) es un apartado nuevo para tareas que el
encargo original dejaba deliberadamente fuera de la app ("lo administrativo
se queda en tus Excel"). Su primera pieza es `/facturas`: emisión de
facturas **exentas de IVA** (art. 20.Uno.13º LIVA — confirmado por Antón,
no lo des por hecho en otro club) con numeración correlativa que **empieza
en 65** porque ya había emitido 1-64 fuera de la app
(`docs/migracion_facturas.sql`).

Decisiones de esta ampliación:
- **Los datos del pagador (nombre, NIF, dirección) NO se guardan como
  perfil reutilizable.** Antón prefirió rellenarlos a mano en cada factura
  antes que crear una ficha de familias en la base de datos — es un dato
  personal más (de padres/madres, no de los deportistas menores) y se
  minimiza no persistiéndolo salvo dentro de la factura ya emitida.
- **Las facturas no se editan ni se borran una vez creadas** (sin política
  RLS de update/delete, a propósito). Es lo que exige Hacienda: un error se
  corrige con una rectificativa, nunca tocando la original.
- Los datos fiscales del emisor (NIF G88525589, dirección) están en
  `src/lib/emisor.ts`, fijos — solo cambian si el club se traslada.

## Ampliación de alcance: un deportista puede estar en varios grupos

Antón reorganizó los grupos de natación en 13 horarios sueltos por día
(ej. "Martes Avanzado 19h" y "Jueves Avanzado 19h" en vez de un único
"Avanzado" que cubría martes y jueves) y confirmó explícitamente que un
mismo deportista puede estar apuntado a varios de esos horarios a la
vez. Por eso `deportistas.grupo_id` (una relación única) dejó de ser
suficiente: ahora la relación deportista↔grupo vive en la tabla
`deportista_grupo` (muchos a muchos, `docs/migracion_grupos_multiples.sql`).

**La columna `deportistas.grupo_id` se queda en la tabla pero la app ya
no la usa para nada** — no la reintroduzcas pensando que es la fuente de
verdad, es un resto histórico. La UI de `/deportistas` cambió de un
desplegable de un grupo a chips para marcar varios, guardados de golpe
con la función `set_grupos_deportista(deportista_id, grupo_ids[])`.

`resultados_calc` ahora expone `grupo_ids` (array) en vez de `grupo_id`;
donde antes se filtraba con `.eq("grupo_id", x)` ahora se filtra con
`.contains("grupo_ids", [x])` — así aparece en la comparativa de un
deportista cualquier grupo al que pertenezca, sin duplicar sus marcas.

## Ampliación de alcance: rankings internos por categoría

`/rankings` (director y entrenador) muestra, por prueba y año, la mejor
marca de cada deportista activo — pensado como contenido fácil de
enseñar en redes ("mejores tiempos 100m libres sub-14 esta temporada").

**Esto toca deliberadamente la frontera de seguridad de `resultados`**
descrita en `schema.sql` ("el historico de marcas y el analisis, no.
Solo el director"). Antón, preguntado explícitamente, pidió que los
entrenadores también vean el ranking. La forma de hacerlo sin abrir esa
frontera entera fue una función `security definer`
(`docs/migracion_rankings.sql`, función `mejores_marcas`) que calcula
SOLO la mejor marca de cada deportista por prueba/año y no expone nada
más: ni el resto del histórico, ni fechas de intentos anteriores, ni
RPE/FC/notas. La tabla `resultados` en sí sigue con la misma RLS de
siempre (entrenador = últimos 7 días, director = todo). Si algún día se
toca esa función, que siga devolviendo solo el mejor-por-deportista, no
el listado completo — es la única razón por la que este agujero es
seguro.

## Ampliación de alcance: qué ven los entrenadores

Antón pidió abrir a los entrenadores: Inicio, Reparto, Entrenamientos,
Registrar test, Grupos y Competiciones (dentro de Análisis).

- **Reparto es de solo lectura para el entrenador**, y le faltan dos
  bloques enteros: el coste/sueldo semanal por entrenador y el cuadro de
  personal (email/teléfono). Antón lo confirmó explícitamente al
  preguntarle — no dio por hecho que "ver reparto" incluyera sueldos
  ajenos. `RepartoGrid` recibe un `esDirector` que oculta esos dos
  bloques. La página también deja de pedir
  `tarifas_entrenador`/`personal_temporada` a la API si no es director,
  no solo de mostrarlo (menos superficie, no solo CSS). En la vista de
  entrenador cada grupo muestra **solo los entrenadores asignados** a él
  (chips sólidos) o "Sin entrenador asignado" — Antón lo pidió para la
  logística (saber quién va a cada entreno). El director sigue viendo la
  lista entera como botones para asignar/quitar.
  - Para que el entrenador vea el **nombre** de los demás, `reparto/page.tsx`
    ya no pide `perfiles` directamente (la RLS `p_perfil_propio` solo deja
    al entrenador ver su propia fila → todos los grupos le salían "Sin
    entrenador asignado") sino la función `entrenadores_visibles()`
    (`docs/migracion_entrenadores_visibles.sql`, `security definer`,
    devuelve solo `id, nombre` del equipo técnico activo). Mismo patrón
    que `mejores_marcas`: abrir una rendija sin exponer email/teléfono de
    `perfiles`. Antón la ejecuta a mano en Supabase.
  - **Ventana de semanas para el entrenador**: el entrenador solo puede
    ver el reparto hasta la semana que "se abre" el **sábado anterior**
    (`maxLunesEntrenador = lunesDe(hoy + 2 días)` en `reparto/page.tsx`).
    Si pide una semana más adelante por URL, `redirect` a esa semana
    tope; el `→` de "semana siguiente" se oculta (`puedeAvanzar`). El
    director no tiene límite. Es un tope de UI (la RLS de `asignaciones`
    sigue siendo `aprobado()` para leer), no una frontera de seguridad —
    Antón lo pidió para que el equipo no vea repartos a medio hacer.
- **Competiciones se separó de `/analisis` a su propia ruta
  `/competiciones`**, visible para ambos roles, porque `/analisis`
  entero sigue siendo solo-director (Ficha y Grupo tocan el histórico de
  marcas, que es la frontera de seguridad de siempre). El entrenador ve
  la lista pero no puede crear ni borrar resultados (`soloLectura` en el
  componente `Competiciones`, más el guard `requireDirector()` de
  siempre en las server actions — las dos cosas, no solo la UI). Esto
  obligó a ampliar la política de lectura de la tabla `competiciones` de
  `es_director()` a `aprobado()` — ver
  `docs/migracion_competiciones_lectura_entrenadores.sql`. Crear/borrar
  sigue siendo solo del director, sin tocar.

## Ampliación de alcance: conexión con Strava

Muchos deportistas ya usan Strava, así que además de los tests manuales
(`/tests`) el director puede ver su volumen real de entrenamiento
(`/analisis`, pestaña Ficha). Decisiones tomadas al construirlo:

- **Los deportistas no tienen cuenta en la app** (solo director/entrenador
  la usan). Por eso conectar Strava es un enlace público sin login, igual
  que `/horario-publico`: `/strava-conectar/[id]`. El director copia el
  enlace de cada deportista desde `/deportistas` (botón "Enlace Strava") y
  se lo manda por WhatsApp; el deportista lo abre, pulsa "Conectar con
  Strava" una vez, y ya está.
- **No se guarda ninguna actividad.** Solo existe `strava_conexiones`
  (token + refresh_token por deportista, `docs/migracion_strava.sql`). Las
  actividades se piden a la API de Strava en directo cada vez que se abre
  la ficha del deportista (`src/lib/strava.ts`,
  `/api/strava/resumen`), incluyendo la renovación automática del token
  cuando caduca (dura ~6h). Menos datos guardados del deportista, menos
  que proteger — coherente con "sin datos personales sensibles" del
  encargo original.
- El alta del token (tras autorizar en Strava) y su renovación **solo las
  hace el servidor con la clave de servicio** (`createAdminClient`, mismo
  patrón que el webhook de inscripciones) — no hay política de
  insert/update/delete en `strava_conexiones`, así que nadie puede escribir
  ahí desde el navegador.
- Hacen falta dos variables de entorno en Vercel: `STRAVA_CLIENT_ID` y
  `STRAVA_CLIENT_SECRET` (de la app registrada en
  https://www.strava.com/settings/api, con "Authorization Callback Domain"
  = `triatlonalpedrete.vercel.app`). Si el dominio de la app vuelve a
  cambiar, hay que actualizar tanto eso en Strava como el `SITE_URL` fijo
  en `src/app/strava-conectar/[id]/page.tsx` y `/api/strava/callback`.
- Por ahora el resumen solo se ve en `/analisis`, que sigue siendo
  solo-director (misma frontera de siempre: histórico de rendimiento
  individual). La API `/api/strava/resumen` ya admite también entrenador
  por si algún día se abre esa pestaña como se hizo con
  `/rankings` — no lo des por hecho sin que Antón lo pida explícitamente.
- El intercambio de código por token con Strava tiene que mandarse como
  `application/x-www-form-urlencoded` (`URLSearchParams`), **no JSON** —
  Strava lo rechaza en silencio con un error genérico
  (`{"resource":"Application","field":"","code":"invalid"}`) si se manda
  como JSON. Costó una ronda de depuración encontrarlo.
- El resumen desglosa por disciplina (natación/ciclismo/carrera, mismo
  criterio que `COLOR_DISC` en `AnalisisClient`) mapeando el `type` de
  Strava (`disciplinaDeStrava` en `src/lib/strava.ts`) — así se puede
  comparar con Tests sin mezclar todo en un único total. También incluye
  ritmo/velocidad (según disciplina), FC media/máxima y desnivel, todo de
  la misma llamada a `/athlete/activities` (sin peticiones extra por
  actividad, para no gastar cupo de la API de Strava).

### Métricas avanzadas (NP/TSS/IF/VI, GAP, deriva de FC)

Antón pidió, además del resumen básico, poder calcular carga de
entrenamiento de verdad (potencia normalizada, TSS, IF, VI en ciclismo y
carrera con Stryd; ritmo ajustado a la pendiente y deriva cardíaca en
carrera). Decisiones tomadas:

- **Perfil fisiológico por deportista**: `fc_reposo`, `ftp_ciclismo_w`,
  `ftp_carrera_w` (Stryd) y `ritmo_umbral_s_km` son columnas nuevas de
  `deportistas` (`docs/migracion_metricas_avanzadas_strava.sql`).
  `fc_max_ref` y `peso_ref` ya existían desde el `schema.sql` original
  pero no tenían ningún formulario — ahora se editan junto a las nuevas en
  el desplegable "Perfil fisiológico" de la Ficha en `/analisis`
  (`PerfilFisiologicoEditor`, acción `actualizarPerfilFisiologico`).
- **Sí se guardan actividades**, a propósito, rompiendo la norma de "nada
  se persiste" del resto de la integración de Strava: calcular NP/TSS
  exige el segundo a segundo de cada actividad (`/activities/{id}/streams`),
  y pedirlo en directo cada vez agotaría el cupo de peticiones de Strava.
  Por eso existe `strava_actividades`, y por eso **la sincronización es
  manual** (botón "Sincronizar" en la Ficha, `sincronizarStrava` en
  `analisis/actions.ts` → `sincronizarActividadesStrava` en
  `src/lib/strava.ts`), no automática ni en segundo plano — este proyecto
  no tiene cron ni workers, son planes gratuitos.
- **NP/potencia media no piden stream**: `weighted_average_watts` /
  `average_watts` ya vienen en el resumen de actividades de Strava si el
  dispositivo mandó potencia real (`device_watts: true`) — vale tanto para
  ciclismo (potenciómetro) como para carrera con Stryd, es el mismo campo.
  Solo GAP y deriva de FC piden el stream (`obtenerStreamsActividad`), y
  solo para carrera/ciclismo (no natación).
- Las fórmulas (`src/lib/stravaMetricas.ts`, funciones puras) son
  estándar del sector: Coggan (NP/IF/VI/TSS), Minetti et al. 2002 (coste
  energético según pendiente, para GAP), método de desacople Potencia:FC
  o Ritmo:FC (1ª mitad vs 2ª mitad) para la deriva cardíaca.
- **Antón pidió también SWOLF y oscilación vertical/tiempo de contacto en
  carrera — eso NO se ha construido porque la API pública de Strava no
  los expone**, ni siquiera si el reloj del deportista los calcula (son
  datos propios de Garmin Connect que Strava no reenvía a apps
  terceras). Si esto se vuelve a pedir, no es un olvido: haría falta una
  integración aparte con la API de Garmin (u otro fabricante), fuera de
  alcance por ahora.
- **Lo mismo pasa con la HRV (variabilidad de la frecuencia cardíaca,
  agosto 2026)**: aunque el reloj la mida, Strava no la expone en su
  API — viviría en Garmin Connect (u Oura/Whoop), que exige su propio
  alta de desarrollador y normalmente aprobación aparte por ser un dato
  de salud, no de entrenamiento. No construido, mismo motivo que SWOLF.
- La ventana de sincronización son los últimos 60 días, hasta 50
  actividades por sincronización — límite deliberado para no disparar el
  número de peticiones a Strava en una sola pulsación del botón.

## Ampliación de alcance: próximas competiciones

`/competiciones` ahora tiene dos pestañas (`CompeticionesTabs`): **Próximas**
y **Resultados** (esta última es la vista que ya existía). Son conceptos
distintos a propósito:

- `competiciones` (ya existía) = resultado de un deportista concreto en
  una carrera que ya pasó (tiempo, clasificación).
- `proximas_competiciones` (nueva, `docs/migracion_proximas_competiciones.sql`)
  = calendario general del club, sin ligar a deportistas — solo nombre,
  fecha, lugar, disciplina y notas. Antón lo confirmó explícitamente: de
  momento es un calendario informativo ("a qué carreras vamos"), no una
  lista de inscritos por carrera. Si más adelante pide saber quién va a
  cada una, hay que añadir una tabla puente tipo `deportista_grupo`, no
  forzarlo dentro de esta tabla.

Misma visibilidad que Resultados: lectura para director y entrenador
(`aprobado()`), alta/borrado solo director (`es_director()`), sin
política de update (igual que `competiciones`: un error se borra y se
vuelve a crear, no se edita). Las carreras con fecha pasada no se borran
solas — se quedan colapsadas en un desplegable "Ya pasadas" al final de
la pestaña Próximas, hasta que el director las borre a mano.

## Ampliación de alcance: programación de entrenamientos (vista semanal)

`/programacion` es una vista distinta de los mismos datos de `/publicar` +
`/entrenamientos` (tabla `sesiones`), no una tabla nueva: en vez de la
lista cronológica de siempre, organiza por día de la semana con
navegación anterior/siguiente (`lunesDe` de `src/lib/date.ts`). Antón
confirmó explícitamente que quería esto — una vista de calendario — y no
planificación por fases/bloques de temporada ni plantillas reutilizables
de entrenamiento (ambas se descartaron al preguntarle). Mismas reglas de
visibilidad que `/entrenamientos`: el entrenador solo ve sesiones
`publicada = true`, el director ve también los borradores (marcados con
un chip "Borrador"). Visible para director y entrenador en el menú, junto
a Entrenamientos.

## Ampliación de alcance: histórico de documentos de pedidos

`/pedidos` incorpora un histórico de los PDF que se mandan al proveedor de
ropa (`DocumentosPedido.tsx`) — antes la app no guardaba ningún archivo en
ningún sitio, esto es la primera vez que se usa **Supabase Storage**
(`docs/migracion_pedidos_documentos.sql`, bucket privado
`pedidos-documentos`).

- El PDF se sube **directo desde el navegador al bucket** (no pasa por una
  server action ni por el servidor de Next.js) — las server actions no son
  el sitio para mover archivos binarios grandes. La action
  `crearDocumentoPedido` solo registra el nombre y la ruta después de que
  la subida ya haya terminado.
- El bucket es privado: se ve con `createSignedUrl` (caduca a los 2
  minutos), nunca con una URL pública fija.
- Mismo criterio de acceso que el resto de `/pedidos`: solo director, tanto
  en la tabla `pedidos_documentos` como en las políticas de
  `storage.objects` del bucket (`es_director()` en las tres, leer/subir/
  borrar).
- Al borrar un documento se borra primero el archivo del bucket y luego la
  fila de la tabla — si algún día se cambia el orden, un fallo a mitad
  dejaría un archivo huérfano en Storage sin fila que lo referencie.

## Ampliación de alcance: documentos en Jornadas de colegios

`/jornadas` incorpora el mismo patrón de histórico de documentos que
`/pedidos` (`DocumentosJornada.tsx`,
`docs/migracion_jornadas_documentos.sql`, bucket privado
`jornadas-documentos`) — mismo diseño, mismo criterio de acceso
(`es_director()`), misma razón: subida directa desde el navegador al
bucket, nunca por una server action. Ver la sección "Histórico de
documentos de pedidos" más arriba para el porqué de cada decisión, es
idéntico aquí salvo el nombre del bucket/tabla.

Primer uso: un listado de los 39 colegios de Educación Infantil y
Primaria de la zona noroeste (Alpedrete, Collado Villalba, Moralzarzal,
Guadarrama, Galapagar, Navacerrada, Cercedilla, San Lorenzo de El
Escorial) con teléfono, dirección y email, para tener a mano al organizar
jornadas de promoción. Teléfono/dirección salen del buscador oficial de
centros de la Comunidad de Madrid (no publica email de los públicos); el
email se sacó de la web propia de cada centro o su ficha en EducaMadrid.

## Ampliación de alcance: informe descargable e entrenamiento diario con RPE

Dos piezas nuevas sobre la integración de Strava, agosto 2026:

- **`/analisis/informe/[id]`** — informe de un deportista para descargar
  (perfil fisiológico, mejores marcas por prueba, competiciones, resumen
  Strava de las últimas 4 semanas), en una página imprimible de fondo
  blanco con `window.print()`, mismo patrón que ya usaba
  `/facturas/[numero]` (`PrintButton`/`ImprimirButton`, sin librería de
  PDF, el navegador hace de motor). Solo director, como el resto de
  `/analisis`. Enlace "Descargar informe" en la Ficha individual.
- **`/entrenamiento-diario`** — a diferencia de `/analisis` (solo
  director), esta pantalla es para **director y entrenador** a
  propósito: Antón confirmó explícitamente que quería que los
  entrenadores pudieran registrar la percepción del esfuerzo (RPE) de
  cada sesión, porque son ellos quienes están presentes en el
  entrenamiento del día a día — no se abrió el resto de `/analisis`
  (histórico de tests, perfil fisiológico) para no romper esa frontera de
  seguridad ya cerrada, esta es una pantalla nueva y separada, con solo
  lo necesario para ver los últimos 7 días de actividades de Strava
  (vatios medio/máximo, FC media/máxima, velocidad, desnivel) y anotar el
  RPE. El RPE no viene de Strava — se guarda en `strava_rpe`
  (`docs/migracion_strava_rpe.sql`), única tabla de Strava en la que
  escriben director **y** entrenador directamente desde el navegador
  (todas las demás tablas de Strava solo las escribe el servidor).
- `obtenerResumenStrava` (`src/lib/strava.ts`) ahora también trae
  `potencia_media_w`/`potencia_max_w` del resumen de actividad de Strava
  (mismo endpoint que ya se pedía, sin coste extra de cupo) — solo si
  `device_watts` es `true`, igual criterio que las métricas avanzadas: no
  mostrar una estimación de Strava como si fuera un dato real de sensor.

## Ampliación de alcance: Balance del club

`/balance` (dentro de Administración, solo director) es dinero real, no
estimaciones — a propósito distinto de `/pagos` (que sigue siendo un
cálculo del coste de nómina según tarifas × horas del reparto, no un
gasto registrado). Antón pidió explícitamente que las nóminas se anoten
a mano como cualquier gasto, no que se calculen solas desde Reparto —
así el balance solo cuenta dinero que de verdad ha entrado o salido.

- Tabla nueva `movimientos_club` (`docs/migracion_balance.sql`): tipo
  ingreso/gasto, categoría, concepto libre, importe, fecha. RLS
  director-only, igual que `facturas` y `pagos_extra`.
- **No duplica `facturas` ni `pagos_extra`** — esas tablas siguen siendo
  la fuente de verdad de facturación y nóminas extra respectivamente. El
  balance las lee y sube a los totales del mes (de solo lectura ahí,
  marcadas "Factura"/"Nómina extra"), pero se gestionan y se borran desde
  sus propios apartados, no desde `/balance`.
- Categorías de gasto fijas, confirmadas por Antón: Nóminas entrenadores,
  Piscina, Pistas de atletismo, Seguro anual, Ropa deportiva, Liga de
  Talentos/Triatlón Adultos, Otros gastos. Ingreso: Cuotas de socios,
  Otros ingresos. Si pide una categoría nueva, añadirla a
  `INGRESO_CATEGORIAS`/`GASTO_CATEGORIAS` en `BalanceView.tsx` — son un
  array fijo en el código, no una tabla, a propósito (pocas y estables).

## Ampliación de alcance: Liga de Talentos

`/liga-talentos` (solo director, confirmado explícitamente: "solo lo
quiero ver yo") es un seguimiento aparte del catálogo fijo de tests del
club — a propósito no reutiliza `tipos_test`/`resultados`, porque aquí
las pruebas son las que Antón decida sobre la marcha (texto libre en
`liga_talentos_marcas.prueba`), no un catálogo cerrado de 20 pruebas.

- `liga_talentos_marcas`: una prueba, un tiempo (ej. "Natación 300m").
  Se muestra como tabla ancha (filas = deportistas, columnas = cada
  prueba distinta que haya), con la mejor marca de cada columna
  resaltada — mismo formato que el Excel de origen de Antón, a
  propósito, para poder comparar de un vistazo.
- `liga_talentos_carreras`: carreras con tramos de duatlón (carrera, T1,
  bici, T2, carrera) y tiempo total. `deportista_id` es opcional y hay un
  campo `equipo` porque algunos resultados son de un equipo de relevos,
  no de un deportista suelto (ej. "Relevo Parejas Mixtos"). Se agrupa por
  nombre de carrera y se ordena por tiempo total — el más rápido primero,
  con medallas 🥇🥈🥉 en los tres primeros.
- Es de **solo visualización por ahora** (sin formulario de alta en la
  app) — Antón confirmó que de momento prefiere pasar los datos y que se
  carguen por SQL en vez de tener que rellenar un formulario cada vez.
  Si más adelante pide meter datos él mismo desde el móvil, hay que
  añadir un formulario, no está construido todavía.
- Al cargar tiempos desde un Excel/ODS, cuidado con los "TIEMPO TOTAL"
  que vienen mal formateados por Excel (ej. "33:58:00" en vez de "33:58"
  cuando el total supera cierto minutaje) — mejor recalcular el total
  sumando los tramos que fiarse del texto de la celda.

## Ampliación de alcance: imagen de Rankings para Instagram

En `/rankings`, botón "📸 Descargar imagen para Instagram" —genera una
imagen cuadrada (1080×1080, `generarImagenRanking` en
`RankingsClient.tsx`) con el top 8 de la prueba/año/categoría
seleccionados, usando el `<canvas>` del navegador (sin librerías, sin
servidor). Antón preguntó por conectar la app con WhatsApp e Instagram:

- **Instagram**: se descartó publicar automáticamente (exige cuenta de
  empresa vinculada a Facebook + revisión de Meta) a favor de esto —
  genera la imagen, el director la sube él mismo. No hay ninguna cuenta
  de Instagram conectada a la app, ni se guarda ni se envía la imagen a
  ningún sitio, solo se descarga.
- **WhatsApp**: Antón pidió mensajes automáticos, pero eso exige la API
  de WhatsApp Business (verificación de empresa por Meta, número
  verificado, plantillas aprobadas, normalmente con coste recurrente por
  mensaje a través de un proveedor tipo Twilio) — se le explicó el
  alcance real y **no se ha construido nada**, queda pendiente si decide
  seguir adelante sabiendo el coste/tiempo que implica. El correo de
  bienvenida automático (Apps Script) sigue siendo el único canal
  realmente automatizado que tiene el club.

## Ampliación de alcance: alta automática de deportista al inscribirse

`/api/inscripciones/webhook` (agosto 2026) ahora, además de guardar la
inscripción y mandar el correo de bienvenida, **da de alta al deportista
automáticamente** en `deportistas` — Antón lo pidió explícitamente
después de que se le confirmara que antes esto no pasaba solo.

- Se crea **sin categoría ni grupo** (eso no se puede inferir del
  formulario) — el director lo rellena después con el botón "editar"
  nuevo en `/deportistas` (nombre/ref/categoría — antes solo eran
  editables los grupos, no estos tres campos, así que se añadió
  `actualizarDatos` en `deportistas/actions.ts` a la vez que esto).
- **No duplica**: si ya existe un deportista con ese nombre exacto
  (`ilike`, no distingue mayúsculas pero sí acentos — no usa
  `unaccent()` porque el webhook usa el cliente JS de Supabase, no SQL
  crudo), no crea una fila nueva. No es infalible (un acento distinto sí
  colaría un duplicado), pero es un filtro razonable para un proceso
  automático — el director sigue pudiendo fusionar duplicados a mano si
  se cuelan, como se ha hecho antes en este proyecto.
- Si el alta automática falla por cualquier motivo, **no rompe el
  webhook**: la inscripción y el correo de bienvenida se guardan igual,
  el fallo solo queda en los logs de Vercel. El director siempre puede
  dar de alta a mano desde `/deportistas` si hace falta.

## Ampliación de alcance: los entrenadores ven los perfiles de deportistas

`/deportistas` (agosto 2026) dejó de ser solo-director: Antón pidió
explícitamente que los entrenadores pudieran ver el grupo de natación de
cada deportista desde su perfil. Como esa página no tiene ningún dato
personal sensible (solo nombre, ref, categoría y grupos — nada de
DNI/domicilio/teléfono, coherente con "sin datos personales" del encargo
original), se abrió en modo solo-lectura en vez de crear una vista
paralela:

- La página ahora deja pasar a cualquier `aprobado()` (no solo
  `rol === "director"`) y calcula `esDirector` para pasarlo a
  `DeportistasList`.
- `DeportistasList` oculta con `esDirector &&` todo lo que modifica datos
  para el entrenador: el botón "+ Alta", "editar" (datos), "Enlace
  Strava", "Dar de baja/Reactivar" y el editor de grupos (el bloque de
  grupos se queda como texto de solo lectura, sin `onClick`). El
  entrenador ve nombre, ref, categoría y grupos de natación de cada
  deportista, nada más.
- Las server actions (`actualizarGrupos`, `cambiarActivo`,
  `actualizarDatos`, `altaDeportista`) ya tenían `requireDirector()` desde
  antes — la vista solo-lectura es defensa en profundidad de la UI, no
  la única barrera.
- Se añadió `/deportistas` a `ENTRENADOR_ITEMS` en `NavBar.tsx` (antes
  solo estaba en `DIRECTOR_ITEMS`). `/grupos` (listado inverso: por grupo
  → sus deportistas) ya era visible para el entrenador desde antes; esto
  añade el sentido contrario (por deportista → sus grupos), que es lo
  que se pidió como "perfil".

## Ampliación de alcance: vincular inscripciones con su deportista, sin duplicar

Antón detectó dos problemas en `/inscripciones` (agosto 2026) tras cargar
el histórico: casi nada salía como "Vinculada" aunque el deportista ya
existiera, y a veces se duplicaba el deportista. Causa real (revisando
`src/app/api/inscripciones/webhook/route.ts`):

- El alta automática comparaba nombres con
  `.filter("nombre", "ilike", nombreCompleto)` — sin comodines `%` eso es
  una **igualdad exacta** salvo mayúsculas/minúsculas, no una búsqueda
  flexible. Un espacio doble, un acento distinto o un espacio final
  (habitual en datos de formulario) hacía que no encontrara al
  deportista que ya existía y creara uno nuevo → duplicado.
- El webhook nunca escribía `inscripciones.deportista_id` — ni al crear
  el deportista ni al encontrarlo ya existente — así que toda
  inscripción salía "Sin vincular" pasara lo que pasara.

Arreglo (`docs/migracion_matching_deportistas.sql`, Antón tiene que
ejecutarlo en Supabase):

- Función `deportista_id_o_alta(nombre)`, `security definer`, que busca
  con `unaccent(lower(trim(nombre)))` (mismo criterio que todas las
  cargas de este proyecto) y solo si no encuentra a nadie da de alta uno
  nuevo — y siempre devuelve el id, que el webhook usa para rellenar
  `inscripciones.deportista_id` justo después de insertar la
  inscripción.
- Un `update` de backfill en el mismo archivo vincula con ese criterio
  todas las inscripciones que ya estaban guardadas (históricas y las que
  habían entrado en vivo desde que existe el alta automática).
- Una consulta de diagnóstico agrupa `deportistas` por nombre
  normalizado para encontrar duplicados ya existentes — **no los
  fusiona sola**, porque dos deportistas reales podrían coincidir en
  nombre por casualidad; hay que revisar la lista con Antón y fusionar
  a mano los que de verdad sean la misma persona (mover sus
  grupos/resultados/tests al que se quede).

## Ampliación de alcance: sincronización completa de Inscripciones (no solo altas)

**Bug encontrado revisando esto (agosto 2026), probablemente la causa
real de "varios apuntados y no se han actualizado":** el Apps Script
(`docs/apps_script_inscripciones.gs`) llevaba apuntando a
`https://gestionclaude.vercel.app/...`, un dominio que da 404 — la app
real está en `triatlonalpedrete.vercel.app` (confirmado también en
`src/app/strava-conectar/[id]/page.tsx` y en el propio correo de
bienvenida). Apps Script no avisa de un 404 salvo que alguien mire los
registros de ejecución a mano, así que ninguna respuesta nueva del
formulario llegaba a la app desde que se instaló — todo lo que hay
cargado hasta ahora entró por la carga manual del histórico, no por el
webhook en vivo. Corregido el dominio en el script y en
`docs/COMO_ACTIVAR_GOOGLE.md`.

Aprovechando que había que arreglar eso, Antón pidió además que
Administración > Inscripciones sea **siempre un espejo exacto** del
Google Sheet — no solo que se añadan altas nuevas, sino que lo que se
borre o cambie en la hoja también se refleje, y sin duplicados. Por eso
además del webhook de una fila suelta (`/api/inscripciones/webhook`, se
mantiene como red de seguridad) existe ahora
`/api/inscripciones/sincronizar`:

- El Apps Script, en vez de mandar solo la respuesta que acaba de
  llegar, **relee la hoja entera** (`leerTodasLasFilas`) y manda todas
  las filas de golpe cada vez que entra una respuesta nueva
  (`sincronizarTodoAhora`, también se puede ejecutar a mano desde el
  editor de Apps Script sin esperar a una respuesta nueva).
- El endpoint hace insertar/actualizar/**borrar**: cualquier
  inscripción que ya no esté en la hoja se borra de la tabla (no toca al
  deportista vinculado, solo el registro administrativo). El
  emparejamiento es por nombre normalizado
  (`normalizarNombre` en `src/lib/inscripciones.ts`, mismo criterio
  unaccent+lower+trim que el resto del proyecto) — no hay ningún id
  estable que venga de Google Sheets.
- **Guardia de seguridad**: si llegan menos de `MINIMO_FILAS` (10) filas
  válidas, el endpoint rechaza la petición sin tocar nada, por si el
  Apps Script no llegó a leer bien la hoja — así un fallo de lectura no
  puede borrar sin querer toda la tabla.
- Procesa las filas en lotes de 8 en paralelo (`TAMANO_LOTE`) para no
  encadenar ~100 idas y vueltas seguidas a Supabase; tiene
  `export const maxDuration = 60` por margen, ya que este endpoint no lo
  llama nadie esperando una respuesta rápida en pantalla (lo llama Apps
  Script en segundo plano).
- Cada fila procesada pasa también por `deportista_id_o_alta` (igual que
  el webhook de una fila), así que sigue dando de alta y vinculando
  deportistas automáticamente.
- `src/lib/inscripciones.ts` saca a un sitio común el parseo de fecha,
  limpieza de campos y normalización de nombre que antes solo vivían
  dentro del webhook de una fila — los dos endpoints los comparten ahora.

## Ampliación de alcance: biblioteca de rutas (desde Strava)

`/rutas` (director y entrenador, agosto 2026) es una biblioteca de
salidas de ciclismo — carretera y montaña — pero **no se rellena a
mano**: se genera pulsando "Sincronizar rutas", que recorre a TODOS los
deportistas con Strava conectado (`strava_conexiones`) y guarda sus
salidas de ciclismo reales de los últimos 90 días
(`sincronizarRutasClub` en `src/lib/strava.ts`, tabla `rutas_strava`,
`docs/migracion_rutas.sql`). Antón lo pidió explícitamente así: "que se
vayan generando de Strava, de las rutas ya realizadas por los
integrantes del club que tengan sincronizado" — no quería un catálogo
manual.

Decisiones:
- **No reutiliza `strava_actividades`** (la tabla de métricas avanzadas
  de `/analisis`) aunque se parezcan — esa tabla se sincroniza
  deportista a deportista desde su Ficha y descarga el stream segundo a
  segundo de carrera/ciclismo para GAP/deriva de FC, cosa que aquí
  sobra (una biblioteca de rutas no necesita eso) y saldría caro en
  peticiones a Strava si se hiciera para todo el club de golpe.
  `rutas_strava` es una tabla mucho más ligera: solo nombre, distancia,
  desnivel, quién la hizo y fecha.
- **Distingue carretera de montaña por el `type` de Strava**
  (`TIPO_A_RUTA` en `src/lib/strava.ts`): `MountainBikeRide` → montaña,
  el resto de tipos de bici (`Ride`, `VirtualRide`, `EBikeRide`,
  `GravelRide`, `Handcycle`) → carretera. `disciplinaDeStrava()` (la
  función que ya existía) no sirve para esto porque mete todo el
  ciclismo en un único cajón sin distinguir montaña de carretera.
- **Se agrupan por distancia y desnivel parecidos, no por nombre ni por
  GPS** (`agruparRutas` en `RutasClient.tsx`, agosto 2026, pedido
  explícito de Antón tras verlo desplegado): dos salidas del mismo tipo
  cuentan como "la misma ruta" si su distancia no difiere más de un 10%
  (mínimo 1 km) y su desnivel no difiere más de un 20% (mínimo 30 m) de
  la media del grupo. Es aproximado a propósito — reconocer la ruta de
  verdad exigiría comparar trazados GPS, fuera de alcance — así que dos
  rutas distintas de tamaño parecido pueden acabar juntas en el mismo
  grupo. La tabla en sí (`rutas_strava`) sigue guardando una fila por
  salida real (clave primaria = id de actividad de Strava); el
  agrupamiento es solo de cara a la pantalla, no toca los datos. Cada
  grupo se despliega para ver las salidas sueltas que lo componen (quién,
  cuándo, enlace a Strava).
- Sincronización manual (botón, solo director), no automática — mismo
  motivo que el resto de Strava en este proyecto: sin cron ni workers,
  para no gastar cupo de la API sin que nadie lo haya pedido. Cada
  pulsación trae hasta 90 días atrás por deportista; pulsarlo varias
  veces no duplica nada (`upsert` por id de actividad), así que la
  biblioteca solo crece con el tiempo según se va pulsando.
- Cada ruta enlaza a `strava.com/activities/{id}` para ver el trazado
  sobre el mapa real de Strava — la app no dibuja mapas propios.

## Ampliación de alcance: cuota mensual de socios por Stripe

Antón pidió poder cobrar la cuota del club online en vez de perseguir
transferencias/SEPA a mano. Hay dos importes únicos en todo el club, 44€
y 30€ al mes (confirmado explícitamente, no hace falta más granularidad
de precios).

- **`/cuota`** — página pública, sin login (igual que
  `/horario-publico` y `/strava-conectar/[id]`): la familia escribe el
  nombre del deportista, elige 44 o 30 €/mes, y se le redirige a Stripe
  Checkout en modo **suscripción** (cobro automático cada mes hasta que
  se cancele). El enlace se comparte a mano (WhatsApp, email...), no hay
  ningún sitio de la app que lo enlace públicamente a propósito.
- **Los precios se crean "al vuelo"** con `price_data` en la sesión de
  Checkout (`/api/cuotas/crear-sesion`) en vez de tener productos
  predefinidos en el Dashboard de Stripe — así Antón no tiene que
  configurar nada en Stripe aparte de las claves de API; los dos
  importes están fijados en el código
  (`IMPORTES_VALIDOS` en esa misma ruta).
- **`/api/stripe/webhook`** confirma los pagos de verdad: cuando se
  completa el checkout, cuando se cancela una suscripción, o cuando
  falla un cobro (`impago`). Guarda/actualiza `cuotas_stripe`
  (`docs/migracion_cuotas_stripe.sql`) usando la clave de servicio — la
  tabla no tiene política de insert/update, solo de lectura para el
  director (mismo patrón que `strava_conexiones`).
- **`/cuotas`** (dentro de Administración, solo director) — lista quién
  paga, cuánto y en qué estado (activa/cancelada/impago), con el total
  mensual recaudado ahora mismo. No sustituye a `/balance`: de momento
  son dos sitios separados (si más adelante Antón quiere que las cuotas
  de Stripe suban también al total de `/balance` automáticamente, hay
  que sumarlas ahí explícitamente — no está hecho todavía).
- **No se ha metido esto en `/facturas`** — son cosas distintas: las
  facturas son documentos formales numerados que emite el club (con NIF,
  IVA exento, etc.), las cuotas de Stripe son un cobro recurrente
  informal. Si más adelante Antón quiere generar factura automática por
  cada cobro de cuota, es una pieza nueva, no está construida.

### Cuenta de Stripe: lo que tiene que hacer Antón, no algo que yo pueda hacer

Como con Strava, Claude no puede crear la cuenta de Stripe ni vincular
la cuenta bancaria del club — Antón ya tiene la cuenta creada pero
**sin cuenta bancaria vinculada todavía**, así que de momento solo puede
funcionar en modo prueba (`sk_test_...`), no cobrar dinero real
(`sk_live_...`) hasta que Stripe termine de verificar el club.

Hacen falta dos variables de entorno en Vercel:
- `STRIPE_SECRET_KEY` — Dashboard de Stripe > Developers > API keys.
- `STRIPE_WEBHOOK_SECRET` — Dashboard de Stripe > Developers > Webhooks
  > Add endpoint, URL `https://triatlonalpedrete.vercel.app/api/stripe/webhook`,
  eventos `checkout.session.completed`, `customer.subscription.updated`,
  `customer.subscription.deleted` > Signing secret.

## Revisión completa de la app (agosto 2026)

Antón pidió una pasada entera comprobando que todo funciona bien, casi
un mes después de ir añadiendo cosas sin parar. Se revisó: permisos de
cada pantalla contra su guard real, políticas RLS de cada tabla que usa
el código, el patrón "nunca `throw` en una server action", el límite de
1000 filas de Supabase en listados que pueden crecer, y las páginas
públicas en directo (`/horario-publico`, `/cuota`). Un hallazgo real:

- **`copiarSemanaAnterior` en `/reparto` no era atómico**: borraba las
  asignaciones de la semana destino y luego insertaba las copiadas, en
  dos pasos sueltos desde el navegador — si el segundo fallaba, la
  semana destino se quedaba vacía sin forma de deshacerlo. Arreglado con
  una función de Postgres (`copiar_asignaciones_semana`,
  `docs/migracion_copiar_asignaciones_atomico.sql`) que hace las dos
  cosas dentro de una sola transacción, mismo espíritu que
  `set_grupos_deportista` y que `publicarSesion` (crea borrador, publica
  al final).

Cosas que se miraron y están bien tal cual, por si alguien se pregunta
lo mismo más adelante:
- `emitirFactura`, `publicarSesion` y las acciones de `/reparto` no
  comprueban `rol === "director"` en el propio código — dependen solo de
  la política RLS (`es_director()` en `facturas`/`sesiones`/
  `asignaciones`). Confirmado que esas políticas sí existen y sí
  bloquean a un entrenador, así que no es un agujero de seguridad, solo
  un estilo distinto al resto de `actions.ts` (que sí comprueban el rol
  antes, para dar un mensaje de error más claro que el que devuelve
  Postgres). No es urgente, pero si se toca alguno de esos archivos, más
  vale unificarlo al patrón `requireDirector()` de los demás.
- `resultados_calc` (la vista) no tiene `security_invoker`, así que en
  teoría podría no respetar el RLS de quien pregunta si algún día se
  consulta desde una pantalla de entrenador — hoy no pasa porque las 4
  pantallas que la usan (`/analisis`, `/analisis/informe/[id]`,
  `/resultados`, su export) son todas solo-director. Si se abre esa vista
  a entrenadores algún día, revisar esto primero.

## Ampliación de alcance: carga de entrenamiento (CTL/ATL/TSB)

Antón pidió, dentro de `/analisis` (Ficha del deportista), la curva de
gestión del rendimiento que hace popular TrainingPeaks: CTL ("forma
física", media móvil exponencial de 42 días del TSS diario), ATL
("fatiga", lo mismo a 7 días) y TSB (CTL − ATL, "forma"). No hacía falta
construir nada nuevo de Strava para esto — el TSS por actividad ya se
guardaba en `strava_actividades` desde las métricas avanzadas
(ciclismo/carrera con FTP). Lo que faltaba era juntar esos TSS día a día
en la media móvil, que es pura función matemática
(`calcularCargaEntrenamiento` en `src/lib/stravaMetricas.ts`) — sin
tocar la base de datos ni pedir nada nuevo a Strava.

- **Natación no tiene fórmula de TSS real** (no hay FTP de natación ni
  potenciómetro). Antón pidió explícitamente meter un **TSS fijo de 35
  por cada sesión de natación** en vez de dejarla fuera de la carga
  total — es una estimación deliberada, no un cálculo real, y así queda
  comentado en `sincronizarActividadesStrava`
  (`src/lib/strava.ts`) para que no se confunda con las demás disciplinas
  el día que alguien lo revise.
- El componente `CargaEntrenamiento` (en `AnalisisClient.tsx`) pide hasta
  120 días atrás de `strava_actividades` — hacen falta bastantes semanas
  de datos sincronizados para que la curva de CTL tenga sentido, no
  solo las últimas sesiones. Si no hay suficiente, avisa en vez de
  enseñar un gráfico vacío o engañoso.
- CTL/ATL arrancan en 0 el primer día con datos de esa persona
  (simplificación estándar del propio modelo: no se conoce su carga de
  antes de esa fecha) — así que la curva de los primeros ~42 días
  siempre sube desde cero, no es un error.
- Mismo botón "Sincronizar" de siempre (dentro de "Métricas avanzadas")
  alimenta esta curva — no hay un botón aparte.
- **Actualización**: Antón pidió quitar la lista visible de "Métricas
  avanzadas" (el detalle NP/IF/VI/TSS/GAP/deriva actividad por
  actividad) — no le hacía falta verla, solo la curva de forma. El
  cálculo y el guardado siguen pasando igual (`strava_actividades` sigue
  llenándose al pulsar "Sincronizar", que ahora vive dentro de la propia
  tarjeta "Carga de entrenamiento"), solo se quitó el componente
  `MetricasAvanzadasStrava` de `AnalisisClient.tsx` — si algún día hace
  falta volver a mostrar ese detalle actividad por actividad, está en el
  historial de git, no hay que rehacerlo desde cero.

## Ampliación de alcance: los entrenadores publican sus propios entrenamientos

`/publicar` (agosto 2026) dejó de ser solo del director — Antón pidió
explícitamente que cada entrenador pueda subir los entrenamientos que va
a realizar, pensado sobre todo para que lo hagan los sábados por la
tarde/noche de cara a su sesión. **No se puso ninguna restricción técnica
de día/hora** — es solo el hábito que va a tener el equipo, no algo que
la app bloquee fuera de ese horario; si en algún momento Antón quiere que
de verdad se bloquee fuera de esa franja, es una pieza nueva.

- RLS (`docs/migracion_publicar_entrenadores.sql`): se añadieron dos
  políticas nuevas en vez de tocar la que ya había — `p_ses_admin`
  (director, `for all`) se queda igual, y se suma
  `p_ses_crear_aprobado` (cualquier `aprobado()` puede insertar una
  sesión nueva) y `p_ses_actualizar_propia` (puede actualizar **solo la
  que él mismo creó** — necesario porque `publicarSesion` la crea como
  borrador y la marca "publicada" en un segundo paso; sin esto un
  entrenador podría crear la sesión pero no llegar a publicarla). Mismo
  patrón en `sesion_grupo` con `p_sesgr_crear_aprobado`. Las políticas
  RLS se combinan con OR, así que el director sigue pudiendo
  editar/borrar cualquier sesión de cualquiera, igual que siempre.
- **No hay ningún botón de editar ni borrar sesiones en la app**, ni
  para el director ni para el entrenador — la política de actualizar
  la propia sesión existe solo para que el flujo interno
  borrador→publicar funcione, no porque haya pensado un formulario de
  edición. Si algún día se pide editar entrenamientos ya publicados,
  hace falta construir esa pantalla, la RLS ya lo permitiría para el
  autor pero el director seguiría necesitando una vía aparte (no es su
  propio `autor_id`).
- `/entrenamientos` ahora muestra "Publicado por X" en cada tarjeta
  (antes no hacía falta, porque siempre era el director) — se une a
  `perfiles` por `autor_id` con el alias `autor:perfiles!sesiones_autor_id_fkey(nombre)`.
- `/publicar` se añadió a `ENTRENADOR_ITEMS` en `NavBar.tsx`, y el botón
  "+ Publicar" de `/entrenamientos` ya no está condicionado a
  `esDirector`.
- **Bug real encontrado al probarlo (agosto 2026)**: a los entrenadores
  les fallaba publicar con "new row violates row-level security policy
  for table sesiones", incluso con `p_ses_crear_aprobado` ya puesta.
  Motivo: `publicarSesion` hace `insert(...).select("id")`, que exige
  permiso de **lectura** sobre la fila recién insertada, no solo de
  escritura — y `p_ses_leer` decía "el director ve todo, el entrenador
  solo lo publicado", pero en ese instante la sesión es todavía un
  borrador (`publicada = false`). Arreglado con una política de lectura
  más, `p_ses_leer_propia` (`docs/migracion_publicar_entrenadores_lectura_propia.sql`):
  cualquiera puede leer **su propia** sesión sin importar si está
  publicada. Si algún día se añade otra tabla con este mismo patrón de
  "crear borrador → publicar en un segundo paso" para no-directores, hay
  que acordarse de esta misma trampa: la política de INSERT no basta si
  el código hace `.select()` justo después.

## Página temporal: guía de la reunión de entrenadores

`/guia-entrenadores` (agosto 2026) es un caso especial: una guía de qué
puede ver y hacer un entrenador en cada sección de la app, pensada para
la reunión de Antón con su equipo el 1 de septiembre de 2026. El
director la ve siempre; a los entrenadores **solo se les abre durante
una ventana de 24 horas** (1-sep 16:00 → 2-sep 16:00, hora de España),
fuera de eso la página les devuelve un aviso de "no disponible" en vez
de redirigirles fuera — así no hace falta que Antón se acuerde de
quitarla a mano ni de tocar permisos el día después.

- Las horas están escritas en UTC en el código
  (`VENTANA_INICIO`/`VENTANA_FIN` en `src/app/guia-entrenadores/page.tsx`)
  porque España está en horario de verano (CEST, UTC+2) en septiembre:
  16:00 hora de España = 14:00 UTC. Si esto se reutiliza para otra fecha
  fuera del horario de verano (finales de octubre en adelante), el
  desfase pasa a ser de solo 1 hora (CET, UTC+1) — hay que recalcular,
  no copiar el mismo `+2` sin pensarlo.
- A propósito **no se ha añadido al menú** (`NavBar.tsx`): es un enlace
  que Antón comparte directamente con los entrenadores para la reunión,
  no una sección permanente. Si en el futuro se usa este mismo patrón
  para otra guía puntual, plantearse entonces si merece la pena
  parametrizar las fechas en vez de tenerlas fijas en el código.
- El contenido está deliberadamente duplicado del texto del propio
  código de la app (qué ve cada rol en cada pantalla) en vez de leerlo
  de algún sitio dinámico — es una foto fija de agosto 2026. Si los
  permisos de los entrenadores cambian más adelante, esta página se
  queda desactualizada y no se entera nadie automáticamente.

## Ampliación de alcance: entrenamiento diario, listado desplegable con datos en directo

`/entrenamiento-diario` (agosto 2026) cambió dos veces seguidas:

1. Primero pasó de enseñar de golpe los entrenos de todos los
   conectados a un **listado vertical** de nombres que se despliegan al
   pinchar (pedido explícito de Antón, "como TrainingPeaks").
2. Antón detectó que al pinchar en alguien veía datos desactualizados —
   la causa real: la página pedía a Strava los entrenos de **todos** los
   conectados de golpe al cargar, así que si la dejabas abierta un rato
   y luego pinchabas en alguien, veías la foto de cuando se abrió la
   página, no el momento del clic.

Arreglado pasando la petición a Strava a **bajo demanda**: `page.tsx`
ahora solo trae la lista de quién tiene Strava conectado (sin llamar a
Strava en absoluto) más el mapa de RPE ya guardados (consulta a
Supabase, no a Strava). `EntrenamientoDiarioClient.tsx` pide
`/api/strava/resumen?deportistaId=X` (la misma API que ya usaba
`/analisis`) **justo al pinchar** en una persona, cada vez — nunca
reutiliza una carga anterior de la misma persona, así que reabrir a
alguien siempre trae lo último de verdad. De paso la página carga mucho
más rápido con muchos conectados, porque ya no dispara N peticiones a
Strava de golpe al entrar.

## Ampliación de alcance: grupos que se pagan a 0€, sin importar quién los cubra

Antón pidió (septiembre 2026) que **Martes Avanzado 19h** y **Jueves
Avanzado 19h** se paguen a 0€/hora al entrenador que sea, con carácter
retroactivo desde siempre. Hasta ahora la tarifa solo se podía ajustar
por disciplina (`TARIFA_GENERAL`) o por entrenador
(`tarifas_entrenador`, ej. Celia cobra más) — nunca por un grupo
concreto. `tarifaDe` (`src/lib/costes.ts`) admite ahora un cuarto
argumento opcional, el nombre del grupo: si coincide (sin distinguir
mayúsculas) con `GRUPOS_SIN_PAGO`, devuelve 0€ sin mirar tarifa general
ni de entrenador. `/reparto` (`RepartoGrid.tsx`) y `/pagos`
(`PagosView.tsx`) ya le pasan `g.nombre` en la llamada.

**Por qué no hizo falta ninguna migración ni tocar datos viejos para
que fuera "retroactivo"**: el coste de `/reparto` y `/pagos` no se
guarda en ninguna tabla — se calcula al vuelo (horas × tarifa) para la
semana que se esté mirando, pasada o futura. En cuanto se desplegó el
cambio de código, cualquier semana anterior que se consulte ya sale con
esos dos grupos a 0€, sin ningún dato que migrar. Esto es distinto de
`movimientos_club` (Balance): esa tabla sí que guarda gastos ya
introducidos a mano con el importe real que se pagó en su día — este
cambio no toca ni debe tocar esas filas, porque son dinero que ya salió
de verdad antes de que existiera esta regla.

Si en el futuro se añaden más grupos con esta misma excepción, se
añaden al `Set` `GRUPOS_SIN_PAGO` en `src/lib/costes.ts` — no hace
falta ninguna migración de base de datos para esto, es una constante en
el código.

**Actualización (noviembre 2026): `GRUPOS_SIN_PAGO` está vacío otra vez.**
Martes/Jueves Avanzado 19h dejaron de estar a 0€. Motivo real de aquella
regla: Medio y Avanzado de las 19h son **un solo entreno** (dos grupos
de nadadores distintos, casi siempre el mismo entrenador) y no había que
pagarlo dos veces. Pero dejar el Avanzado a 0€ penalizaba a quien tenía
marcado solo el Avanzado: a Celia le salían 4 horas al mes sin cobrar
(355 € en vez de 423 €; sus tarifas propias son 17/17/22 €/h).
`calcularFilas` ya cuenta una sola vez cada franja (mismo día y misma
hora) por entrenador, y eso basta. Antón lo pidió así: para facturar y
pagar, ese entreno cuenta como uno aunque operativamente haya dos
grupos. Consecuencia a tener presente: si dos entrenadores DISTINTOS
tienen marcado uno cada uno (Medio uno, Avanzado otro), los dos cobran;
si algún día eso se quiere evitar, hay que añadir la lógica cruzada entre
entrenadores, hoy no existe.

**Excepción por persona + día (ampliada dos veces)**: primero Antón
pidió que **Diego Gil Gordillo** no cobrara por dar Atletismo 1A/1B
Lunes en concreto (persona + grupo exacto); al comprobarlo dijo que la
idea real era más amplia — que **no cobre ningún lunes**, sea cual sea
el grupo que le toque ese día. Se cambió de "persona + nombre de grupo"
a "persona + día de la semana": `ENTRENADOR_DIA_SIN_PAGO` en
`src/lib/costes.ts` (`{ entrenador: "diego gil gordillo", dia: "lunes"
}`), y `tarifaDe` ahora recibe también `diasGrupo` (el array `dias` del
propio grupo, ej. `['lunes']`) para poder comprobarlo. Sigue sin afectar
a otro entrenador que cubra un grupo del lunes — es "esta persona, ese
día", no "ese día para todos". Misma comparación tolerante a espacios
de más que las excepciones anteriores.

**Si esta excepción no aplica y Diego sigue saliendo con coste el
lunes**, lo primero a comprobar es que su nombre de **entrenador**
(`perfiles.nombre`, la cuenta con la que inicia sesión — puede ser
distinto del nombre en `deportistas` si hay alguna variación) coincide,
una vez sin acentos/mayúsculas/espacios de más, con "diego gil
gordillo":
```sql
select id, nombre, rol from perfiles where rol = 'entrenador' and unaccent(lower(nombre)) like '%gil%gordillo%';
```
Si el nombre real difiere del literal usado en el código, hay que
actualizar `ENTRENADOR_DIA_SIN_PAGO` para que coincida exactamente
(normalizado) con lo que hay en `perfiles.nombre`.

## Ampliación de alcance: coste semanal visible + corte mensual

`/pagos` (septiembre 2026) ya tenía la parte de fondo montada desde
antes (agregaba las semanas del mes en una tabla de totales al final),
pero cada bloque de "Semana N" solo enseñaba **horas** por disciplina,
no el coste en euros — así que no se veía la progresión semana a
semana, solo el cierre final. Se añadió una columna "Coste" y una fila
"Coste semanal" a cada tabla de semana (`PagosView.tsx`), reutilizando
el `coste`/`completo` que `calcularFilas` ya calculaba por entrenador
pero no se mostraba a ese nivel. Justo debajo de la última semana del
mes sigue la tabla "Total {mes}" que ya existía (agregado real de todas
las semanas + pagos extra) — con esto la pantalla se lee de corrido:
coste de cada semana, y al llegar a la última, el corte total del mes
justo debajo.

## Ampliación de alcance: corte mensual también en Reparto

Antón pidió que el corte acumulado del mes saliera también en
`/reparto`, justo debajo de "Coste semanal" (no solo en `/pagos`). Para
que las dos pantallas calculen exactamente igual, se sacó `calcularFilas`
(antes solo vivía dentro de `PagosView.tsx`) a `src/lib/costes.ts` como
función compartida — recibe grupos, entrenadores, las asignaciones de
una semana y las tarifas, y devuelve coste/horas por entrenador
aplicando ya las excepciones de grupo y de grupo+entrenador a 0€.

- `/reparto/page.tsx` ahora, **solo si eres director**, además de la
  semana que se está viendo trae también todas las `asignaciones` del
  mes natural en el que cae esa semana (mismo criterio de "mes" que
  `/pagos`: del día 1 al último día del mes), agrupadas por semana.
- El nuevo bloque "Corte del mes" en `RepartoGrid.tsx` sale justo
  después de "Coste semanal", solo para director, sumando el coste de
  cada semana ya guardada del mes con el mismo `calcularFilas` que usa
  `/pagos` — si algún día cambia cómo se calcula el coste, se cambia en
  un solo sitio y las dos pantallas se actualizan igual.
- Es un corte por **mes natural centrado en la semana que estés
  mirando**, no por "mes calendario actual" fijo — si navegas a una
  semana de otro mes, el corte cambia también a ese mes.

## Bug encontrado: las búsquedas de la app no ignoraban acentos

Antón no encontraba a "Martín Arribas del Amo" buscando "martin" (sin
tilde) en Registrar test — el deportista sí estaba bien dado de alta,
el fallo estaba en la propia caja de búsqueda: comparaba el texto letra
por letra con `.toLowerCase().includes(...)`, sin quitar acentos, así
que una tilde de diferencia hacía que no apareciera aunque estuviera en
la lista. Es justo el mismo tipo de problema que ya se resolvía con
`unaccent()` en todo el SQL de este proyecto, pero nunca se había hecho
el equivalente en las búsquedas del navegador (JS).

Arreglado con una función compartida, `sinAcentos()` en
`src/lib/texto.ts` (usa `normalize("NFD")` + quitar diacríticos, el
mismo truco que ya usaba `normalizarNombre` en
`src/lib/inscripciones.ts` para el mismo problema en el lado del
servidor). Se aplicó en las 4 cajas de búsqueda que tenía la app y que
compartían el mismo fallo: **Registrar test**, **Deportistas**,
**Pedidos** (buscador de deportista al crear uno nuevo) y **Rutas**. Si
se añade una caja de búsqueda nueva en el futuro, usar `sinAcentos()` de
`@/lib/texto` en vez de comparar el texto tal cual.

## Ampliación de alcance: stock de camisetas

`/pedidos` (septiembre 2026) tiene ahora una sección de **Stock**
además de los pedidos de siempre — son dos cosas distintas a propósito:

- `pedidos` = un encargo concreto al proveedor para un deportista
  concreto (ya existía).
- `stock_ropa` (nueva, `docs/migracion_stock_ropa.sql`) = lo que el
  club ya tiene guardado físicamente, sin ligar a nadie — sobrantes,
  tallas de repuesto para altas de última hora. Tipo (algodón/técnica) ×
  género (hombre/mujer/unisex) × talla × cantidad, con botones +/− para
  ajustar cantidad sin tener que borrar y volver a crear la fila.

Carga inicial en `docs/seed_stock_ropa_inicial.sql` con los datos que
dio Antón — en "hombre L" y "mujer L" no dio cantidad explícita, se
asumió 1 unidad cada una (se puede corregir directamente con los
botones +/− en la pantalla, sin SQL).

## Cosas que se rompen en este proyecto (aprendidas revisando)

- **Un `update grupos set nombre = X where nombre = 'Y'` con acento en
  `Y` puede no encontrar ninguna fila y no avisar de nada** — un UPDATE
  que no encaja con ninguna fila en Postgres no da error, simplemente no
  cambia nada. Pasó en septiembre 2026: la migración que debía renombrar
  "Carrera Iniciación/Medio/Adultos" a "Atletismo 1A/2/3 Lunes" nunca
  encontró esos nombres exactos (probablemente por un acento mal escrito
  al pegar), así que los grupos de verdad se quedaron con otro nombre
  distinto ("Lunes Atletismo Peques/Medio/Adultos") y nadie se dio
  cuenta hasta que se intentó cargar deportistas en el nombre que se
  creía correcto y no encajó con nada. **Lección**: después de cualquier
  `update` de nombres por texto exacto, comprobar con un `select` que el
  número de filas afectadas es el esperado — no dar por hecho que "no
  dio error" significa "funcionó". Para casos así, mejor comparar por
  `unaccent(lower(trim(...)))` en el propio UPDATE, no por igualdad
  literal.
- **Pegar un SQL grande con acentos/ñ en el SQL Editor de Supabase puede
  corromper esos caracteres** (mojibake: "García" se guarda como
  "GarcÃa", "Gómez" como "GÃ³mez"). Pasó al cargar el histórico de
  inscripciones (agosto 2026): el nombre corrupto no coincidía con el ya
  existente en `deportistas` ni siquiera con `unaccent()` (esa función
  quita acentos de verdad, no arregla un símbolo "Ã" que es una letra
  distinta), así que se creaban personas duplicadas sin que ninguna
  comparación por nombre lo detectara. El arreglo, si vuelve a pasar:
  `update tabla set columna = convert_from(convert_to(columna, 'LATIN1'), 'UTF8') where columna like '%Ã%'`
  en cada columna de texto afectada — revierte exactamente esta
  corrupción (UTF-8 releído como Latin-1). Después hay que repetir la
  fusión de duplicados (`nombres_parecidos`/`fusionar_deportistas`,
  `docs/migracion_detectar_duplicados.sql`), porque los que antes no
  coincidían por el símbolo raro ahora sí. La sincronización en vivo
  desde el Google Forms (`/api/inscripciones/sincronizar`) no debería
  sufrir esto — va por JSON sobre HTTP, sin el paso de copiar/pegar un
  bloque de SQL a mano que fue lo que lo causó aquí.
- **Supabase corta las consultas en 1000 filas.** Cualquier listado que
  pueda crecer con las temporadas (sobre todo el export a Excel, que es el
  respaldo del club) tiene que paginar con `.range()`, o saldrá incompleto
  sin dar ningún error.
- **Los botones se pulsan con las manos mojadas**: mínimo 44px de alto en
  cualquier cosa que se toque a pie de piscina.
- **Escribir en dos tablas seguidas no es atómico.** Si la segunda falla, no
  dejes la primera en un estado visible y roto (ver `publicarSesion`, que
  crea borrador y solo publica al final).
- **Los mensajes de "no hay nada" se multiplican** cuando la lista crece:
  ponlos una vez arriba, no dentro de cada tarjeta, y di qué hacer.
- **Nunca uses `throw new Error(...)` dentro de una server action.** Next.js
  redacta el mensaje en producción (solo deja un "digest" ilegible) — Antón
  lo sufrió con las facturas. Todas las actions devuelven
  `{ error: string } | <resultado>` en vez de lanzar, y quien las llama
  comprueba `"error" in resultado`. Si añades una action nueva, sigue este
  patrón o el mensaje de error nunca llegará a la pantalla en Vercel.

## Ampliación de alcance: "Adultos Competición" a las 20h (septiembre 2026)

Antón pidió que en `/reparto` el turno de adultos de las 20:00 del
**martes** sea un solo grupo, no los tres niveles. Migración
`docs/migracion_adultos_competicion_20h.sql` (Antón la ejecuta a mano en
Supabase — pregúntale si ya lo ha hecho):

- Crea `Martes Competición 20h` y `Jueves Competición 20h` (natación,
  20:00–21:00).
- Marca `activo = false` (no borra) en `Martes Bajo 20h`,
  `Martes Medio 20h`, `Martes Avanzado 20h` y en el grupo antiguo
  `Adultos competicion` del `schema.sql` original. Mismo criterio que la
  reorganización de atletismo: ocultar en vez de borrar para no perder el
  histórico de `asignaciones`.
- Mueve los nadadores de los 3 grupos viejos del martes a
  `Martes Competición 20h` (en `deportista_grupo`).
- **El jueves 20h**: al principio Antón quiso dejar
  `Jueves Bajo/Medio/Avanzado 20h` además del nuevo
  `Jueves Competición 20h`, y luego (septiembre 2026,
  `docs/migracion_jueves_competicion_20h.sql`) cambió de idea: ahora el
  jueves 20h queda **solo** con `Jueves Competición 20h`, igual que el
  martes. Los otros tres están ocultos (`activo = false`) con sus
  nadadores movidos a Competición.

## Ampliación de alcance: orden manual de los grupos en /reparto

`grupos` tiene una columna `orden` (int, default 1000) —
`docs/migracion_orden_grupos.sql`, Antón la ejecuta a mano en Supabase.
`/reparto`, `/grupos`, `/deportistas`, `/publicar` y `/pagos` piden los
grupos con `.order("orden").order("id")` (antes era solo `.order("id")`,
por antigüedad).

`/reparto` **agrupa por día de la semana** (Lunes → Domingo), no por
deporte — Antón lo pidió explícitamente así. El deporte va como etiqueta
de color en cada tarjeta (`DISCIPLINA_TAG`/`DISCIPLINA_LABEL` de
`costes.ts`). El orden lo calcula `RepartoGrid` en cliente:
`diaPrincipal` (primer día de `dias`, así los grupos martes+jueves caen
bajo el martes) → `hora_inicio` → `grupos.orden` → `id`. `costes.ts`
`Grupo` lleva `orden?: number | null` y `reparto/page.tsx` lo pide en el
`select`. Antes esta pantalla tenía secciones por disciplina; si se
vuelve a tocar, no la devuelvas a ese formato.

Esa misma migración (septiembre 2026) hizo la reorganización que pidió
Antón dándome el orden que quería ver:
- Renombró los 4 grupos de atletismo del lunes → 3: `Lunes Atletismo
  Peques` (junta los antiguos `Atletismo 1A Lunes` + `Atletismo 1B
  Lunes`, moviendo a los del 1B), `Lunes Atletismo Medio` (2 Lunes),
  `Lunes Atletismo Adultos` (3 Lunes).
- `Carrera Intermedio`/`Carrera Avanzado` → `Jueves Atletismo
  Medio`/`Jueves Atletismo Avanzado`. `Carrera Mayores` se queda igual.
- `Ciclismo MTB Iniciación` → `Ciclismo MTB Peques`. `Jueves 18h` →
  `Jueves Peques 18h`.
- Grupo nuevo `Martes Fuerza 19h` (disciplina `fuerza`, que ya estaba
  soportada en `costes.ts`/`sesiones` pero no tenía ningún grupo). Antón
  quería fuerza también el jueves y luego se echó atrás: **solo martes**.
- `Ciclismo Carretera` del domingo pasa a tener hora 09:00. Antón creó a
  mano un grupo de carretera los sábados (nombre exacto sin confirmar; la
  migración lo ordena por patrón `ciclismo + sabado + not ilike '%mtb%'`).
- Ocultó (`activo = false`) los grupos de natación de la temporada pasada
  (`Escuela jueves`, `Peques`, `Intermedio`, `Avanzado`) **solo si no
  tenían a nadie apuntado**.

## Archivo de facturas subidas (septiembre 2026)

`/facturas` tiene arriba un bloque "Facturas guardadas" para subir PDF o
foto de facturas (`DocumentosFactura.tsx`,
`docs/migracion_facturas_documentos.sql`, bucket privado
`facturas-documentos`) — mismo patrón y mismo criterio (solo director,
subida directa desde el navegador, URL firmada de 2 minutos) que
`/pedidos` y `/jornadas`. Es un archivo **aparte** de la tabla
`facturas`: sirve para guardar facturas recibidas, escaneadas o emitidas
fuera de la app; las que emite la app siguen numeradas y sin editar como
siempre. Si falta ejecutar la migración, la página no se rompe: muestra
un aviso en vez del bloque.

## Quitar Strava a un deportista (límite de atletas de la app)

La app de Strava tiene un tope de atletas conectados que Antón no puede
ampliar (septiembre 2026). **Borrar la fila de `strava_conexiones` por
SQL NO libera el hueco**: el cupo lo cuenta Strava en su lado, hay que
revocar el acceso allí. Por eso `/deportistas` (solo director) tiene el
botón "Quitar Strava" (con confirmación "¿Seguro?") en cada deportista
conectado, y un filtro "Con Strava conectado (N)" para repasarlos. Llama
a `desconectarStrava` (`src/lib/strava.ts`): POST a
`https://www.strava.com/oauth/deauthorize` con su token y luego borra la
conexión (si el token ya no vale, borra igualmente). Las actividades ya
sincronizadas en `strava_actividades` se conservan. Para volver a
conectarle, se le manda de nuevo su enlace `/strava-conectar/[id]`.

## Ampliación de alcance: seguimiento de lesiones

`/lesionados` (septiembre 2026) es una sección nueva para llevar el
seguimiento de las lesiones de los deportistas — quién, desde cuándo,
qué zona y cómo va evolucionando. Dos tablas nuevas
(`docs/migracion_lesiones.sql`, Antón la ejecuta a mano en Supabase):
`lesiones` (una fila por lesión: deportista, fecha, zona, descripción,
estado activa/recuperado) y `lesion_seguimiento` (el "subapartado de
programación" que pidió — notas de texto libre por fecha, un diario de
cómo evoluciona).

- **Visibilidad confirmada explícitamente por Antón**: director y
  entrenadores ven la sección (los entrenadores están a pie de
  pista/piscina a diario y necesitan saber qué puede o no puede hacer
  cada deportista), pero **solo el director gestiona** — da de alta la
  lesión, la marca como recuperada, añade y borra notas de seguimiento.
  El entrenador es de solo lectura: `LesionadosClient` recibe
  `esDirector` y oculta con esa condición el formulario de alta, el
  formulario de nota nueva y los botones de marcar
  recuperado/reactivar/borrar — mismo patrón que `DeportistasList.tsx`.
- **Seguimiento en texto libre por fecha, no fases estructuradas**:
  Antón, preguntado explícitamente, prefirió notas simples ("reposo",
  "empieza fisio", "vuelta progresiva...") a un modelo con fases fijas.
  Si algún día pide fases/hitos estructurados, es un cambio de modelo de
  datos, no está construido así ahora.
- RLS: lectura para `aprobado()` (ambos roles), escritura
  (insert/update/delete) solo `es_director()` en las dos tablas —
  `lesiones` con políticas separadas por operación (mismo estilo que
  `facturas`), `lesion_seguimiento` con una única política `for all`
  porque ahí no hace falta distinguir update de insert/delete.
  `actions.ts` usa el `requireDirector()` de siempre como defensa en
  profundidad de la UI, no como única barrera.
- `page.tsx` solo pide la lista de deportistas activos (para el
  desplegable de "nueva lesión") **si `esDirector`** — el entrenador no
  la necesita, así que se le manda `[]` en vez de gastar esa consulta de
  balde.
- Las lesiones activas se listan primero; las recuperadas quedan
  colapsadas detrás de un "Ver recuperadas (N)", mismo criterio que "Ya
  pasadas" en Competiciones/Próximas — no se borran al recuperarse, se
  mantiene el histórico.
- Añadido a `DIRECTOR_ITEMS` y `ENTRENADOR_ITEMS` en `NavBar.tsx`, cerca
  del principio de la barra (justo después de "Reparto") a petición de
  Antón, para que se vea sin tener que desplazar la barra superior.

**Documentos por lesión** (mismo día): cada lesión puede llevar PDFs o
imágenes adjuntas (informe del fisio, radiografía, alta médica...),
mismo patrón de Storage que ya usaban `/pedidos` y `/jornadas`
(`docs/migracion_lesiones_documentos.sql`, bucket privado
`lesiones-documentos`, subida directa desde el navegador, nunca por una
server action, `createSignedUrl` a 2 minutos para verlos — ver la
sección "Histórico de documentos de pedidos" más arriba para el porqué
de cada decisión de ese patrón). Única diferencia respecto a esos dos:
aquí cada documento va ligado a una lesión concreta (`lesion_id`), no es
un histórico suelto del apartado — y la **lectura es para director y
entrenador** (`aprobado()`), no solo director, porque el entrenador
puede necesitar ver ese informe; subir y borrar sigue siendo solo del
director. El bloque vive dentro de cada tarjeta de lesión en
`LesionadosClient.tsx` (no es un componente aparte como
`DocumentosPedido.tsx`, porque aquí siempre cuelga de una lesión
concreta, nunca de una lista global).

## Atletismo Lunes: de 3 grupos a 4 de verdad (septiembre 2026)

Antón pidió volver a dividir en dos el grupo `Lunes Atletismo Peques`
(la fusión de `1A`+`1B` que hizo `migracion_orden_grupos.sql`, ver arriba)
porque en la práctica siguen siendo dos grupos con demasiada gente para
uno solo. Quedan 4 grupos reales los lunes: **Peques A**, **Peques B**,
**Medio**, **Adultos** (`docs/arreglo_grupos_atletismo_lunes.sql`,
confirmado ejecutado y verificado — Adultos=28, Medio=14, Peques A=13,
Peques B=5 en la primera carga).

Después llegó una hoja de Excel actualizada con más deportistas para
Peques A/B/Medio (Adultos no se tocó, Antón lo pidió explícitamente
excluido). Cargarla costó varias rondas porque:

- La primera pasada (`docs/actualizar_atletismo_1a_1b_2.sql`) no dejó
  limpio del todo lo viejo en Peques B (gente de la carga original que
  ya no estaba en la hoja nueva se quedó enganchada) — probablemente el
  DELETE del script no llegó a ejecutarse entero, o se pegó solo una
  parte. **Lección**: cuando un recuento no cuadra, pedir siempre la
  lista de nombres real (`select d.nombre from deportista_grupo... `),
  no solo el número — el número solo no dice qué sobra o qué falta.
- **"david de lorenzo Macías" acabó duplicado como dos deportistas**
  distintos (mismo nombre, dos filas de `deportistas`) — probablemente
  de la carga original más la nueva creando cada una su propia fila
  porque en algún punto el nombre no coincidió exactamente. Se fusionó
  con `fusionar_deportistas`, mismo patrón que el caso de Diego Gil
  Gordillo de agosto.
- **Dos nombres estaban en dos grupos a la vez por error de la hoja**,
  no porque fueran dos personas de verdad: "Martín Arribas del Amo"
  (Peques A y B) y "Alba García Palacios" (Peques B y Medio). Antón
  confirmó que se quedan **solo en Peques B** los dos.
- **Dos personas de la carga original casi se pierden**: "Guillermo
  González Serralta" y "JAIME CONTRERAS LOPEZ" no estaban en la
  captura de la hoja nueva que se usó para reconstruir Medio (la
  captura no incluía las primeras filas de esa columna) — se
  recuperaron al pedir la columna completa de la hoja.

Roster final (`docs/reconciliacion_final_atletismo_lunes.sql`, el que
hay que usar si algo de esto se vuelve a descuadrar — es idempotente,
se puede repetir): **Peques A: 12, Peques B: 14, Medio: 15** (Adultos
sigue en 28, sin tocar). Incluye también la reactivación de "Arán
Fernández Martín" (`activo = true` — está en el club de forma temporal,
había sido dado de baja antes).

## Bug encontrado en /reparto: selecciones que "no se guardaban" (septiembre 2026)

Antón reportó que al marcar entrenadores en `/reparto` algunas
selecciones no acababan de quedar guardadas. Cada botón de entrenador
**ya guardaba al momento** (`setAsignacion` en `RepartoGrid.tsx` inserta
o borra directo en `asignaciones` en cuanto se pulsa, no hay ni ha
habido nunca un botón de "Guardar" aparte) — el fallo real eran dos
condiciones de carrera distintas, no la falta de un guardado explícito:

1. **Doble clic rápido en el mismo botón**: `toggle()` leía si ya estaba
   asignado directamente del estado de la última renderización. Si el
   usuario pulsaba dos veces muy seguido antes de que React repintara
   (fácil con muchos botones seguidos en la pantalla), el segundo clic
   volvía a leer el mismo valor "de antes" y mandaba la misma acción que
   el primero en vez de deshacerla — el botón podía acabar visualmente
   marcado sin que el segundo clic hubiera hecho lo que parecía. Se
   añadió un `Set` `guardando` que bloquea (con opacidad y `disabled`)
   ese botón concreto mientras su propio clic todavía está de camino al
   servidor, así un segundo toque no puede pisar al primero.
2. **Cambiar de semana con las flechas no reiniciaba el estado**:
   `RepartoGrid` es un componente cliente con su propio estado
   (`asignado`, inicializado una sola vez al montar). Al navegar de
   semana con los enlaces `←`/`→`, Next.js reutilizaba la misma
   instancia del componente en vez de montarla de nuevo, así que el
   estado de la semana anterior se quedaba pisando al de la nueva
   semana durante un instante — daba la sensación de que un cambio
   recién hecho se había perdido, cuando en realidad pertenecía a otra
   semana. Arreglado añadiendo `key={semana}` en
   `reparto/page.tsx` al renderizar `<RepartoGrid>`: cada semana fuerza
   una instancia nueva del componente, con su estado limpio desde los
   datos reales que acaba de traer el servidor.

Además, a petición explícita de Antón, cada botón muestra ahora una
confirmación visual clara: puntos suspensivos mientras se está
guardando y un check verde (✓) un instante en cuanto el servidor
confirma — sin cambiar el patrón de guardado automático por uno de
"seleccionar y luego guardar", que habría sido un paso extra
innecesario dado que ya se guardaba solo.

Segunda ronda (mismo día): `setAsignacion` (`reparto/actions.ts`) ahora
**vuelve a leer la fila** después de insertar/borrar y devuelve error si
la base de datos no ha quedado como se pedía — un DELETE bloqueado por
RLS no da error en Supabase, solo no borra nada, y el botón habría
cambiado de color igualmente. También llama a `revalidatePath("/reparto")`
(y `copiarSemanaAnterior` igual) para que volver atrás o desde otra
pantalla no enseñe la versión de antes. El error de un botón se muestra
dentro de la tarjeta de su grupo, no solo arriba del todo (no se veía si
estabas más abajo en la lista).

## Mismo entrenador, dos grupos a la vez = un solo entrenamiento (septiembre 2026)

Antón detectó que el coste calculado no coincidía con lo que en la
práctica se paga: en natación, martes y jueves de 19 a 20h, los grupos
"Avanzado" y "Medio" son grupos distintos en la app (categorías
distintas de nadadores) pero **los da la misma persona a la vez, en la
misma piscina** — para el pago cuenta como un solo entrenamiento de una
hora, no como dos.

`calcularFilas` (`src/lib/costes.ts`) cambió de sumar coste grupo a
grupo a agrupar primero las sesiones de un entrenador por **franja
horaria exacta** (mismo día + misma hora de inicio y fin): si dos de sus
grupos caen en la misma franja, solo se paga una vez esa hora (la de
mayor coste entre los dos, para no perder nunca un cobro por casualidad
del orden). Si coinciden en día pero no en horario, siguen contando como
entrenamientos distintos. Esto es independiente de `GRUPOS_SIN_PAGO`
(que sigue dejando el nombre concreto "Martes/Jueves Avanzado 19h" a 0€
sin condición) — las dos reglas conviven: si algún día ese grupo se da
solo, sin "Medio" a la vez, seguiría sin cobrarse por la regla de
`GRUPOS_SIN_PAGO`, no por la de franja horaria.

De paso, este cambio también corrige un fallo más sutil que tenía el
cálculo antiguo: la excepción de Diego Gil Gordillo (no cobra los
lunes) se aplicaba a la tarifa de **todo el grupo de golpe** — si algún
grupo suyo diera lunes Y otro día distinto, el lunes le habría anulado
el cobro del grupo entero, no solo el de ese día. Ahora la tarifa se
calcula día a día dentro del propio grupo, así que un grupo de varios
días con el lunes exento solo pierde el cobro de la sesión del lunes.

`CosteSemanal` en `RepartoGrid.tsx` tenía su propio cálculo duplicado
(no llamaba a `calcularFilas`) — se unificó para que las tres pantallas
que muestran coste (`/reparto` semanal y mensual, `/pagos`) usen
siempre la misma función y no puedan desincronizarse.

## Ampliación de alcance: saber quién ha pagado la cuota cada mes (septiembre 2026)

Antón pidió en `/cuotas` poder ver quién ha hecho ya el pago mensual y
quién se ha quedado sin pagar, no solo si la suscripción sigue activa.
`cuotas_stripe` solo guardaba el **estado actual** de la suscripción
(activa/cancelada/impago) — no había ninguna fila por cada cobro mensual
real, así que no se podía responder "¿ha pagado YA este mes?".

- Tabla nueva `cuotas_pagos` (`docs/migracion_cuotas_pagos.sql`): una
  fila por factura de Stripe (fecha, importe, `pagado`/`pendiente`),
  ligada a su `cuotas_stripe`. Solo lectura para el director, igual
  criterio que el resto de cuotas.
- **No se rellena con un webhook nuevo** (eso solo habría funcionado
  hacia adelante, desde el día que Antón activara un evento nuevo en el
  Dashboard de Stripe) — se trae bajo demanda con el botón "Sincronizar
  pagos con Stripe" en `/cuotas` (`sincronizarPagosCuotas` en
  `src/lib/stripe.ts`, pide a Stripe `invoices.list` de cada
  suscripción). Así funciona también con los cobros de antes de crear
  esta tabla, sin depender de configurar nada más en Stripe.
- `/cuotas` ahora muestra un resumen "Sin pagar en {mes}" arriba, una
  lista de quién falta, y una etiqueta verde/roja en cada fila (Pagado
  {mes} / Sin pagar este mes) — comparando `cuotas_pagos` del mes en
  curso contra las cuotas activas.
- Mismo patrón que Strava/Rutas: sincronización manual con botón, no
  automática (sin cron ni workers, planes gratuitos).

## Cobros reales de Stripe gestionados fuera de /cuota (octubre 2026)

Antón tiene ingresos en su cuenta de Stripe que **no pasan por el
checkout de `/cuota`** — los gestiona él mismo dentro del Dashboard de
Stripe (enlace de pago, factura manual...). Por eso `cuotas_stripe`
seguía vacía aunque ya hubiera cobros reales: esa tabla solo se rellena
cuando alguien paga a través de nuestro checkout, y estos no lo hacían.

Para poder verlos igualmente dentro de la app sin inventarse ninguna
vinculación falsa con `cuotas_stripe`, se añadió un segundo bloque en
`/cuotas`, **"Cobros en Stripe"** (`CobrosStripe.tsx`,
`listarCobrosMes` en `src/lib/stripe.ts`): pide directamente a la API de
Stripe (`charges.list`) los cobros de la cuenta en el mes que se esté
viendo (con navegación ←/→ por mes, mismo patrón que `/pagos`), sin
guardar nada en Supabase — se trae en directo cada vez que se abre la
pantalla, igual criterio que el resumen ligero de Strava en
`/entrenamiento-diario`. Es intencional que sea un listado aparte del de
arriba (cuotas por suscripción): son dos orígenes de dinero distintos
que no se cruzan entre sí; si algún día los cobros manuales empezaran a
hacerse también por `/cuota`, saldrían en los dos sitios sin
duplicarse de verdad (una es la suscripción, la otra es el cobro en sí).

Solo hace falta `STRIPE_SECRET_KEY` para este bloque (no
`STRIPE_WEBHOOK_SECRET`, que es solo para el checkout de `/cuota`). Si
la clave no está puesta, el bloque muestra un aviso en vez de romper la
pantalla.

## Borrar un entrenamiento publicado (octubre 2026)

Antón pidió poder borrar un entrenamiento por si un entrenador se
equivoca al publicarlo. Esto sustituye lo que decía la sección "los
entrenadores publican sus propios entrenamientos" más arriba ("no hay
ningún botón de editar ni borrar"): **borrar sí existe ya, editar sigue
sin existir** (se borra y se vuelve a publicar).

- Botón "Borrar este entrenamiento" (con confirmación "¿Seguro?") al
  final de la ficha `/entrenamientos/[id]` (`BorrarSesion.tsx`), solo si
  eres el director o el autor de esa sesión (`sesion.autor_id`). Se
  puso en la ficha y no en la lista porque cada tarjeta de la lista es
  un enlace entero.
- RLS: `docs/migracion_borrar_sesion_propia.sql` añade
  `p_ses_borrar_propia` (`for delete using (autor_id = auth.uid())`) sin
  tocar `p_ses_admin` del director. Se borran solas las filas de
  `sesion_grupo` y `sesion_vista` (on delete cascade). Antón la ejecuta a
  mano en Supabase.
- `borrarSesion` (`entrenamientos/actions.ts`) pide de vuelta la fila
  borrada (`.delete().select("id")`) y devuelve error si no vino ninguna:
  un DELETE que la RLS bloquea **no da error en Supabase, simplemente no
  borra nada** (mismo motivo que la comprobación de `setAsignacion` en
  `/reparto`). Sin esto, el botón diría "borrado" sin haber borrado.
- Un entrenador puede borrar su sesión en cualquier momento, aunque otros
  ya la hayan abierto; no hay límite de tiempo.

**Cambiar la fecha de un entrenamiento (solo director, mismo día):** en
la ficha `/entrenamientos/[id]` el director tiene un botón "Cambiar
fecha" (`CambiarFecha.tsx`, acción `cambiarFechaSesion`). Solo cambia la
fecha — título, contenido y grupos siguen sin poder editarse. No necesita
migración: `p_ses_admin` ya permite al director actualizar cualquier
sesión. La acción comprueba `rol === "director"` explícitamente aunque la
RLS de un entrenador le deje actualizar sus propias sesiones (existe solo
para el paso borrador→publicar), porque mover fechas de entrenamientos
ya publicados es cosa de dirección.

## Pagos reales frente a la estimación de la app (octubre 2026)

El coste de `/pagos` se calcula al vuelo (horas del reparto × tarifa +
pagos extra) y para septiembre 2026 no coincidía con lo que Antón de
verdad tenía que abonar. En vez de fiarse a ciegas de uno u otro, se
guarda lo **real** y se compara: tabla `pagos_reales`
(`docs/migracion_pagos_reales.sql`, una fila por entrenador y mes, solo
director) y un cuadro "Pagos reales frente a la app" en `/pagos`
(`PagosReales.tsx`) con Reparto / Extras / App / Real / Diferencia
(real − app) por entrenador, más un total. Los entrenadores sin cantidad
real anotada no entran en el total: salen aparte en una línea ("Sin
cantidad real anotada") para no inflar la diferencia.

Cantidades de septiembre 2026 en
`docs/seed_pagos_reales_septiembre_2026.sql` (Celia 377, Nimai 160 +
Gredos, Diego 140, Héctor 80, Nacho 90, Sonia 15). **Nimai: Antón dijo
"160 + Gredos" sin dar el importe de Gredos** — se guardó 160 con una
nota; hay que corregirlo cuando se sepa. El objetivo es encontrar de
dónde sale cada diferencia (grupo mal asignado, semana sin reparto
guardado, tarifa distinta…), no tapar la diferencia.

**Aviso importante sobre `perfiles.nombre` (octubre 2026):** varias
cuentas de entrenador (Diego, Sonia, Celia, Nimai, Héctor) tienen como
nombre su correo en vez de su nombre. Dos consecuencias reales: (1) una
búsqueda por nombre no las encuentra, por eso el seed de pagos reales
busca por **correo** (`personal_temporada` tiene los de todo el equipo);
(2) la regla "Diego no cobra los lunes" (`ENTRENADOR_DIA_SIN_PAGO`)
compara el nombre con "diego gil gordillo" y con el correo como nombre
**nunca se le aplicaba** — causa probable de su diferencia de −40 € en
septiembre. El seed renombra esas cuentas (solo las que aún tienen un
correo como nombre). Pendiente de comprobar al verlo cargado: la
excepción de tarifa de Celia (17 €/h natación/carrera, 22 €/h ciclismo,
`migracion_reparto_entrenadores.sql`) también se insertaba buscando
`perfiles.nombre = 'Celia'`, así que puede no haberse creado nunca.

## Al cargar resultados de una competición: siempre con aviso (octubre 2026)

**Instrucción permanente de Antón:** cada vez que se suba una
clasificación nueva de una competición, se carga directamente en
Competiciones > Resultados (tabla `competiciones`) **y se genera un
aviso para el equipo** para que sepan que ya está subida.

- El aviso es una fila en `avisos` (`docs/migracion_avisos.sql`): título,
  texto corto y `enlace` a `/competiciones`. Inicio (`src/app/page.tsx`)
  lo enseña a director y entrenadores como "Novedades" durante 10 días.
  Incluir el `insert into avisos ... where not exists` en el mismo SQL
  que carga los resultados (modelo: `docs/seed_competiciones_pinto_2026.sql`).
- No hay acceso directo a la base de datos desde aquí: "subir" significa
  dejar el SQL listo y que Antón lo ejecute en Supabase. Decírselo así.
- Fuente habitual: PDFs de clasificaciones de la Federación Madrileña
  (`triatlonmadrid.org`, secciones Clasificaciones y Escolar). **Cuidado
  al leerlos con `pdftotext -layout`**: la columna del club sale
  desplazada una línea y atribuye mal el club a cada nombre. Con
  `pdftotext -raw`, los PDFs escolares dejan nombre+club en una línea y
  dorsal/categoría/tiempo en la siguiente (fiable). Los PDFs de adultos
  siguen mezclando el club entre filas: comprobar siempre cada nombre
  contra las listas del club (`docs/seed_*grupos*.sql`) antes de darlo
  por nuestro (en Pinto 2026 una corredora salía como Alpedrete en
  `-layout` y era de otro club).
- Solo se cargan deportistas del club, nunca el resto de la clasificación.
  Los que no terminaron (DNS) no se registran. El SQL termina con una
  consulta que marca "SIN FICHA" a quien no esté en Deportistas.

## Equipos de prueba (octubre 2026)

`/equipos-prueba` (Administración, solo director) guarda los equipos de una
prueba por equipos — el primer caso fue el **100x100 de natación de
Villanueva de la Cañada 2026**: dos equipos de 10 que Antón montó a mano
con los 200 m de cada nadador. Tablas `pruebas_equipos`, `prueba_equipo` y
`prueba_equipo_miembro` (`docs/migracion_equipos_prueba.sql`; la carga de
ese primer caso está en `docs/seed_equipos_villanueva_2026.sql`).

- Un miembro puede no tener ficha (`deportista_id` null, solo nombre): así
  entraron Armando GSD y Dani GSD, de los que no se sabía el nombre
  completo. Si hay ficha, la pantalla enseña su **mejor 200 m de natación**
  (el menor tiempo del test `200 m natacion`) y la suma/media por equipo.
- Los equipos no se calculan solos: Antón los decide y se mueven con el
  selector "Mover…". La app solo guarda y suma.

- **Casilla de tiempo y club (octubre 2026):** cada nadador de un equipo tiene
  una casilla de 200 m. El tiempo escrito a mano (`prueba_equipo_miembro.tiempo_s`)
  manda; si está vacío se usa su mejor 200 m de natación de Tests. Acepta
  `2:10`, `2:34,7` y `2.10` (así escribe Antón 2 min 10 s). `club` guarda el
  club de quien NO es del nuestro (ej. GSD: Armando y Dani GSD, que no tienen
  ficha ni test y entran con 2:10 a mano).
- **Resultado de la prueba (octubre 2026):** tras la carrera, cada nadador guarda
  su **media por 100 m** y **cuántos 100 m nadó** (`media_100_s`, `tramos_nadados`),
  y cada equipo su **tiempo total** (`prueba_equipo.tiempo_total_s`; la media
  del equipo = total / `pruebas_equipos.tramos`, 100 en un 100x100). Antón pasa
  una **foto con los tiempos** y Claude calcula la media de cada nadador y deja
  el SQL listo para que Antón lo ejecute (no hay acceso directo a la base de datos).

- **Análisis > Ficha: opción "Todos los tests" (noviembre 2026).** Primera entrada
  del desplegable de pruebas (`testId` 0): en vez del gráfico de una prueba,
  enseña todas las pruebas con marcas de ese deportista (mejor, última,
  cambio desde la primera y la lista de marcas con fecha). `TodosLosTests` en
  `AnalisisClient.tsx`.

## Correo semanal del reparto a los entrenadores (noviembre 2026)

Cada **domingo a las 22h (hora de Madrid)** la app manda por correo el reparto
de la semana siguiente a todos los entrenadores y al director (pedido de
Antón). Solo lleva el horario (quién da cada grupo + "tus grupos"), nunca
costes ni datos de contacto.

- Cron: `vercel.json` → `/api/cron/reparto-semanal`, dos entradas (20h y 21h
  UTC) porque Vercel va en UTC y no entiende el horario de verano; la ruta
  comprueba que en Madrid sean de verdad las 22h de un domingo. **En el plan
  gratuito el cron puede llegar en cualquier minuto de esa hora** (22:00-22:59).
- Envío: `src/lib/emailReparto.ts` con nodemailer y Gmail SMTP. Variables en
  Vercel: `GMAIL_USER`, `GMAIL_APP_PASSWORD` (contraseña de aplicación de
  Google) y `CRON_SECRET` (cualquier texto largo; Vercel lo manda solo en el
  cron). Los destinatarios son los `perfiles` activos con rol director o
  entrenador.
- `envios_reparto` (`docs/migracion_envios_reparto.sql`) guarda qué semanas ya
  salieron, para no duplicar. Si la semana no tiene reparto guardado, no manda
  nada.
- Botón "Enviar este reparto por correo a los entrenadores" en `/reparto` (solo
  director): manda esa semana ahora, permite reenviar, y sirve para probar.

## Organización Duatlón (noviembre 2026)

`/duatlon` (Administración, solo director) es el cuaderno de la organización
del I Duatlón Cross Escolar Alpedrete (28/02/2027): Antón quería un sitio
donde ir subiendo cosas. Cada entrada de `duatlon_items` puede llevar nota,
enlace y/o archivo, y marcarse como tarea (pendiente/hecha), ordenadas por
apartado (la lista de apartados es fija, en `src/lib/cuadernos.ts`).

- `docs/migracion_duatlon_organizacion.sql` crea la tabla, el almacén privado
  `duatlon` y carga los enlaces y tareas iniciales. Antón la ejecuta a mano.
- Los archivos se suben directos desde el navegador al almacén (mismo patrón
  que `/pedidos`); se abren con URL firmada de 1 hora.
- La fecha de la prueba (cuenta atrás) está fija en `duatlon/page.tsx`.

## Liga de Clubes y "cuadernos" de Administración (noviembre 2026)

`/liga-clubes` (solo director) guarda la documentación de la Liga de Clubes.
Es el mismo "cuaderno" que `/duatlon`: la pantalla y las acciones son comunes
(`src/components/cuaderno`) y cada cuaderno se define en
`src/lib/cuadernos.ts` (tabla, almacén y apartados). Para otro apartado así:
una entrada ahí, una página de 3 líneas, su migración y la tarjeta en
Administración. `docs/migracion_liga_clubes.sql` la ejecuta Antón a mano.

## Coste mensual: del día 1 al 30/31 exactos (noviembre 2026)

Pedido de Antón: el coste de un mes cuenta **solo los días de ese mes**. Una
semana a caballo reparte cada entrenamiento según su fecha
(`gruposEntreFechas` en `src/lib/costes.ts`, usado por el corte mensual de
`/reparto` y por `/pagos`). Sustituye al criterio anterior ("la semana entera
va al mes de su lunes"). El coste **semanal** de `/reparto` sigue siendo de
lunes a domingo; si la semana toca dos meses, debajo salen los dos cortes.
Cualquier cálculo mensual nuevo tiene que seguir esta regla.
