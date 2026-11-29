import { CuadernoPagina } from "@/components/cuaderno/CuadernoPagina";

const FECHA_PRUEBA = "2027-02-28";

export default function DuatlonPage() {
  // Días que faltan, contando desde hoy en Madrid.
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
  const dias = Math.round((Date.parse(FECHA_PRUEBA) - Date.parse(hoy)) / 86_400_000);

  return (
    <CuadernoPagina
      id="duatlon"
      evento={{
        nombre: "I Duatlón Cross Escolar Alpedrete",
        fecha: "Domingo 28 de febrero de 2027",
        dias,
      }}
    />
  );
}
