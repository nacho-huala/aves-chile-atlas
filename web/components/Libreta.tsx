"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { exportar, importar, useLibreta, vaciar } from "@/lib/libreta";
import { MarcarAve } from "@/components/MarcarAve";
import { Icono } from "@/components/Icono";
import { unoDeCada } from "@/lib/formato";

interface Ave { slug: string; nombre: string; sci: string; foto: string | null; pct: number; estatus: string | null }
const fecha = (iso?: string) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" }) : "");

export default function Libreta({ especies }: { especies: Ave[] }) {
  const l = useLibreta();
  const [filtro, setFiltro] = useState<"todas" | "visto" | "oido">("todas");
  const [msg, setMsg] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);
  const porSlug = useMemo(() => new Map(especies.map((e) => [e.slug, e])), [especies]);
  const anotadas = Object.entries(l.aves).filter(([s]) => porSlug.has(s))
    .map(([s, r]) => ({ e: porSlug.get(s)!, r, ultima: [r.visto, r.oido].filter(Boolean).sort().at(-1) ?? "" }))
    .sort((a, b) => b.ultima.localeCompare(a.ultima) || a.e.nombre.localeCompare(b.e.nombre, "es"));
  const vistas = anotadas.filter((x) => x.r.visto).length, oidas = anotadas.filter((x) => x.r.oido).length;
  const lista = anotadas.filter((x) => filtro === "todas" || x.r[filtro]);
  // sugerencia: las especies más registradas que aún no están en la libreta
  const faltan = especies.filter((e) => !l.aves[e.slug]).sort((a, b) => b.pct - a.pct).slice(0, 6);

  return (
    <div className="libreta">
      <dl className="libreta__cifras">
        <div><dt>Especies anotadas</dt><dd>{anotadas.length}<small> de {especies.length}</small></dd></div>
        <div><dt><Icono nombre="ojo" tam={14} /> Vistas</dt><dd>{vistas}</dd></div>
        <div><dt><Icono nombre="canto" tam={14} /> Escuchadas</dt><dd>{oidas}</dd></div>
      </dl>
      <div className="libreta__barra" aria-hidden="true"><i style={{ width: `${(100 * anotadas.length) / especies.length}%` }} /></div>

      {anotadas.length === 0 ? (
        <div className="vacio" style={{ marginTop: "var(--esp-5)" }}>
          <span className="titulo-icono__marca"><Icono nombre="libro" tam={22} /></span>
          <b>Tu libreta está vacía</b>
          <p>Empieza por las aves que ves casi todos los días. Toca «La vi» o «La escuché» en cualquiera de estas:</p>
        </div>
      ) : (
        <>
          <div className="chips" role="radiogroup" aria-label="Filtrar la libreta" style={{ margin: "var(--esp-5) 0 var(--esp-3)" }}>
            {([["todas", `Todas (${anotadas.length})`], ["visto", `Vistas (${vistas})`], ["oido", `Escuchadas (${oidas})`]] as const).map(([v, t]) => (
              <button key={v} type="button" role="radio" aria-checked={filtro === v} onClick={() => setFiltro(v)}>{t}</button>
            ))}
          </div>
          <ul className="libreta__lista">
            {lista.map(({ e, r }) => (
              <li key={e.slug}>
                {e.foto ? <img src={e.foto} alt="" loading="lazy" /> : <span className="sin-foto" />}
                <span className="libreta__nombre">
                  <Link href={`/especies/${e.slug}/`}>{e.nombre}</Link>
                  <small><i>{e.sci}</i>{r.visto ? ` · vista el ${fecha(r.visto)}` : ""}{r.oido ? ` · escuchada el ${fecha(r.oido)}` : ""}</small>
                </span>
                <MarcarAve slug={e.slug} nombre={e.nombre} compacto />
              </li>
            ))}
          </ul>
        </>
      )}

      {faltan.length > 0 && (
        <section style={{ marginTop: "var(--esp-6)" }}>
          <h2 className="titulo-3">{anotadas.length ? "Las más comunes que aún no anotas" : "Para empezar"}</h2>
          <ul className="libreta__lista">
            {faltan.map((e) => (
              <li key={e.slug}>
                {e.foto ? <img src={e.foto} alt="" loading="lazy" /> : <span className="sin-foto" />}
                <span className="libreta__nombre"><Link href={`/especies/${e.slug}/`}>{e.nombre}</Link><small>{unoDeCada(e.pct)}</small></span>
                <MarcarAve slug={e.slug} nombre={e.nombre} compacto />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="libreta__respaldo" aria-labelledby="respaldo-t">
        <h2 id="respaldo-t" className="titulo-3">Respaldo</h2>
        <p className="apoyo">Si borras los datos del navegador o cambias de equipo, la libreta no te sigue. Descarga un respaldo y súbelo en el otro navegador: se suma a lo que ya tengas.</p>
        <div className="libreta__acciones">
          <button type="button" className="btn btn--secundario" onClick={() => exportar(l)} disabled={!anotadas.length}><Icono nombre="libro" tam={16} />Descargar respaldo</button>
          <button type="button" className="btn btn--secundario" onClick={() => archivo.current?.click()}><Icono nombre="flecha" tam={16} />Subir respaldo</button>
          <input ref={archivo} type="file" accept="application/json,.json" hidden onChange={async (ev) => {
            const f = ev.target.files?.[0]; ev.target.value = "";
            if (!f) return;
            try { const n = await importar(f, new Set(porSlug.keys())); setMsg(`Listo: se sumaron ${n} especies desde el respaldo.`); }
            catch { setMsg("Ese archivo no es un respaldo de Mi libreta."); }
          }} />
          {anotadas.length > 0 && (confirmar
            ? <span className="libreta__confirmar">¿Borrar toda la libreta? <button type="button" className="btn btn--secundario" onClick={() => { vaciar(); setConfirmar(false); setMsg("Libreta borrada."); }}>Sí, borrar</button><button type="button" className="btn btn--secundario" onClick={() => setConfirmar(false)}>Cancelar</button></span>
            : <button type="button" className="btn btn--secundario" onClick={() => setConfirmar(true)}>Borrar libreta</button>)}
        </div>
        <p className="pie" role="status">{msg}</p>
      </section>
    </div>
  );
}
