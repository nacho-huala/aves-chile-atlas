import { getEspecies } from "@/lib/data";
import Libreta from "@/components/Libreta";

export const metadata = { title: "Mi libreta · Atlas de aves en Chile" };

export default async function PaginaLibreta() {
  const especies = await getEspecies();
  return (
    <main className="pagina" id="contenido">
      <header className="pestana__cabeza">
        <p className="etiqueta etiqueta--sol" style={{ margin: 0 }}>Mi libreta</p>
        <h1>Las aves que has visto y escuchado</h1>
        <p className="cuerpo-l" style={{ maxWidth: "62ch" }}>
          Anota cada especie con «La vi» o «La escuché» desde su ficha, el catálogo o el planificador. Tu libreta se guarda solo en este navegador:
          no hay cuentas ni se envía a ningún servidor.
        </p>
      </header>
      <Libreta especies={especies.map((e) => ({ slug: e.slug, nombre: e.nombre, sci: e.sci, foto: e.foto ?? null, pct: e.pct, estatus: e.estatus ?? null }))} />
    </main>
  );
}
