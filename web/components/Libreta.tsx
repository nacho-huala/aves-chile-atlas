"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { alternarMarca, exportar, importar, useLibreta, vaciar } from "@/lib/libreta";
import { deURLLibreta, dibujarLibreta, urlLibreta } from "@/lib/libreta-compartir";
import { descargar } from "@/lib/compartir";
import { MarcarAve } from "@/components/MarcarAve";
import { Icono } from "@/components/Icono";
import { unoDeCada } from "@/lib/formato";

interface Ave { slug: string; nombre: string; sci: string; foto: string | null; pct: number; estatus: string | null }
const fecha = (iso?: string) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" }) : "");
const sinTildes = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const Foto = ({ e }: { e: Ave }) => (e.foto ? <img src={e.foto} alt="" loading="lazy" /> : <span className="sin-foto" />);

export default function Libreta({ especies }: { especies: Ave[] }) {
  const l = useLibreta();
  const [filtro, setFiltro] = useState<"todas" | "visto" | "oido">("todas");
  const [msg, setMsg] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [compartida, setCompartida] = useState<ReturnType<typeof deURLLibreta>>(null);
  const archivo = useRef<HTMLInputElement>(null);
  const porSlug = useMemo(() => new Map(especies.map((e) => [e.slug, e])), [especies]);
  useEffect(() => { setCompartida(deURLLibreta(new Set(porSlug.keys()))); }, [porSlug]);

  const anotadas = Object.entries(l.aves).filter(([s]) => porSlug.has(s))
    .map(([s, r]) => ({ e: porSlug.get(s)!, r, ultima: [r.visto, r.oido].filter(Boolean).sort().at(-1) ?? "" }))
    .sort((a, b) => b.ultima.localeCompare(a.ultima) || a.e.nombre.localeCompare(b.e.nombre, "es"));
  const vistas = anotadas.filter((x) => x.r.visto).length, oidas = anotadas.filter((x) => x.r.oido).length;
  const lista = anotadas.filter((x) => filtro === "todas" || x.r[filtro]);
  const faltan = especies.filter((e) => !l.aves[e.slug]).sort((a, b) => b.pct - a.pct).slice(0, 6);

  if (compartida) return <LibretaCompartida c={compartida} porSlug={porSlug} cerrar={() => { window.history.replaceState(null, "", "/libreta/"); setCompartida(null); }} />;

  return (
    <div className="libreta">
      <dl className="libreta__cifras">
        <div><dt>Especies anotadas</dt><dd>{anotadas.length}<small> de {especies.length}</small></dd></div>
        <div><dt><Icono nombre="ojo" tam={14} /> Vistas</dt><dd>{vistas}</dd></div>
        <div><dt><Icono nombre="canto" tam={14} /> Escuchadas</dt><dd>{oidas}</dd></div>
      </dl>
      <div className="libreta__barra" aria-hidden="true"><i style={{ width: `${(100 * anotadas.length) / especies.length}%` }} /></div>

      <BuscarAve especies={especies} />

      {anotadas.length > 0 && (
        <>
          <div className="chips" role="radiogroup" aria-label="Filtrar la libreta" style={{ margin: "var(--esp-5) 0 var(--esp-3)" }}>
            {([["todas", `Todas (${anotadas.length})`], ["visto", `Vistas (${vistas})`], ["oido", `Escuchadas (${oidas})`]] as const).map(([v, t]) => (
              <button key={v} type="button" role="radio" aria-checked={filtro === v} onClick={() => setFiltro(v)}>{t}</button>
            ))}
          </div>
          <ul className="libreta__lista">
            {lista.map(({ e, r }) => (
              <li key={e.slug}>
                <Foto e={e} />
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
          <h2 className="titulo-3">{anotadas.length ? "Las más comunes que aún no anotas" : "Para empezar: las más comunes"}</h2>
          <ul className="libreta__lista">
            {faltan.map((e) => (
              <li key={e.slug}>
                <Foto e={e} />
                <span className="libreta__nombre"><Link href={`/especies/${e.slug}/`}>{e.nombre}</Link><small>{unoDeCada(e.pct)}</small></span>
                <MarcarAve slug={e.slug} nombre={e.nombre} compacto />
              </li>
            ))}
          </ul>
        </section>
      )}

      <CompartirLibreta l={l} porSlug={porSlug} total={especies.length} orden={anotadas.map((x) => x.e.slug)} />

      <section className="libreta__respaldo" aria-labelledby="respaldo-t">
        <h2 id="respaldo-t" className="titulo-3">Respaldo</h2>
        <p className="apoyo">Si borras los datos del navegador o cambias de equipo, la libreta no te sigue. Descarga un respaldo y súbelo en el otro navegador: se suma a lo que ya tengas.</p>
        <div className="libreta__acciones">
          <button type="button" className="btn btn--secundario" onClick={() => exportar(l)} disabled={!anotadas.length}><Icono nombre="descargar" tam={16} />Descargar respaldo</button>
          <button type="button" className="btn btn--secundario" onClick={() => archivo.current?.click()}><Icono nombre="libro" tam={16} />Subir respaldo</button>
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

/** Buscador de las 566 especies: anota cualquiera sin pasar por su ficha. */
function BuscarAve({ especies }: { especies: Ave[] }) {
  const [q, setQ] = useState("");
  const res = useMemo(() => {
    const t = sinTildes(q.trim());
    if (t.length < 2) return [];
    const rango = (n: string) => (n.startsWith(t) ? 0 : n.split(/[\s-]/).some((w) => w.startsWith(t)) ? 1 : 2);
    return especies.map((e) => ({ e, n: sinTildes(e.nombre), s: sinTildes(e.sci) }))
      .filter((x) => x.n.includes(t) || x.s.includes(t))
      .sort((a, b) => rango(a.n) - rango(b.n) || b.e.pct - a.e.pct).slice(0, 8).map((x) => x.e);
  }, [q, especies]);
  return (
    <section className="libreta__buscar" aria-labelledby="buscar-ave-t">
      <h2 id="buscar-ave-t" className="titulo-3">Anota una especie</h2>
      <label className="plan-buscar">
        <Icono nombre="ave" tam={18} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca por nombre: chucao, cóndor, Zonotrichia…" aria-label="Buscar especie para anotar" />
      </label>
      {q.trim().length >= 2 && (
        res.length
          ? <ul className="libreta__lista libreta__resultados" aria-live="polite">
              {res.map((e) => (
                <li key={e.slug}>
                  <Foto e={e} />
                  <span className="libreta__nombre"><Link href={`/especies/${e.slug}/`}>{e.nombre}</Link><small><i>{e.sci}</i> · {unoDeCada(e.pct)}</small></span>
                  <MarcarAve slug={e.slug} nombre={e.nombre} compacto />
                </li>
              ))}
            </ul>
          : <p className="apoyo">No encontramos «{q}» entre las {especies.length} especies registradas en Chile.</p>
      )}
    </section>
  );
}

/** Imagen para redes, enlace de solo lectura, texto y botones de mensajería. */
function CompartirLibreta({ l, porSlug, total, orden }: { l: ReturnType<typeof useLibreta>; porSlug: Map<string, Ave>; total: number; orden: string[] }) {
  const [nombre, setNombre] = useState("");
  const [img, setImg] = useState<{ blob: Blob; src: string } | null>(null);
  const [aviso, setAviso] = useState("");
  const aves = orden.map((s) => ({ slug: s, nombre: porSlug.get(s)!.nombre, visto: !!l.aves[s]?.visto, oido: !!l.aves[s]?.oido }));
  const clave = JSON.stringify([nombre, aves]);
  useEffect(() => {
    let vivo = true;
    const t = setTimeout(() => dibujarLibreta({ nombre, total, aves }).then((blob) => {
      if (vivo) setImg((prev) => { if (prev) URL.revokeObjectURL(prev.src); return { blob, src: URL.createObjectURL(blob) }; });
    }), 300);
    return () => { vivo = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  if (!aves.length) return null;
  const url = typeof window !== "undefined" ? urlLibreta(l, nombre) : "";
  const v = aves.filter((a) => a.visto).length, o = aves.filter((a) => a.oido).length;
  const texto = `${nombre.trim() ? `La libreta de aves de ${nombre.trim()}` : "Mi libreta de aves"}: ${aves.length} especies en Chile (${v} vistas, ${o} escuchadas). Las últimas: ${aves.slice(0, 6).map((a) => a.nombre).join(", ")}.`;
  const avisar = (m: string) => { setAviso(m); setTimeout(() => setAviso(""), 2500); };
  const copiar = async (t: string, m: string) => { try { await navigator.clipboard.writeText(t); avisar(m); } catch { avisar("No se pudo copiar"); } };
  const archivo = img ? new File([img.blob], "mi-libreta-de-aves.png", { type: "image/png" }) : null;
  const puedeCompartir = typeof navigator !== "undefined" && !!navigator.share;
  const compartir = async () => {
    try {
      if (archivo && navigator.canShare?.({ files: [archivo] })) await navigator.share({ files: [archivo], title: "Mi libreta de aves", text: `${texto}\n${url}` });
      else await navigator.share({ title: "Mi libreta de aves", text: texto, url });
    } catch { /* cancelado */ }
  };
  const enc = encodeURIComponent;
  return (
    <section className="compartir libreta__compartir" aria-labelledby="compartir-libreta-t">
      <h2 id="compartir-libreta-t" className="titulo-icono"><span className="titulo-icono__marca" aria-hidden="true"><Icono nombre="compartir" tam={20} /></span><span>Comparte tu libreta</span></h2>
      <div className="compartir__grid">
        <figure className="compartir__img">
          {img ? <img src={img.src} alt={`Imagen para compartir: libreta con ${aves.length} especies`} /> : <div className="compartir__cargando">Preparando la imagen…</div>}
          <figcaption className="pie">Formato vertical 4:5 para Instagram, Facebook o WhatsApp. Muestra tus 12 anotaciones más recientes.</figcaption>
        </figure>
        <div className="compartir__acciones">
          <label className="libreta__nombre-campo">Tu nombre en la imagen (opcional)
            <input value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Vicky" />
          </label>
          {puedeCompartir && <button type="button" className="btn btn--primario" onClick={compartir}><Icono nombre="compartir" tam={18} />Compartir…</button>}
          <button type="button" className={`btn ${puedeCompartir ? "btn--secundario" : "btn--primario"}`} disabled={!img} onClick={() => img && descargar(img.blob, "mi-libreta-de-aves.png")}><Icono nombre="descargar" tam={18} />Descargar imagen</button>
          <button type="button" className="btn btn--secundario" onClick={() => copiar(url, "Enlace copiado")}><Icono nombre="enlace" tam={18} />Copiar enlace a mi libreta</button>
          <button type="button" className="btn btn--secundario" onClick={() => copiar(`${texto}\n${url}`, "Texto copiado")}><Icono nombre="copiar" tam={18} />Copiar como texto</button>
          <div className="compartir__redes" aria-label="Compartir en">
            <a href={`https://wa.me/?text=${enc(`${texto}\n${url}`)}`} target="_blank" rel="noopener noreferrer"><Icono nombre="whatsapp" tam={18} />WhatsApp</a>
            <a href={`https://x.com/intent/post?text=${enc(texto)}&url=${enc(url)}`} target="_blank" rel="noopener noreferrer" aria-label="Compartir en X"><Icono nombre="x" tam={16} />X</a>
            <a href={`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`} target="_blank" rel="noopener noreferrer"><Icono nombre="facebook" tam={18} />Facebook</a>
          </div>
          <p className="pie" role="status">{aviso || "El enlace muestra qué especies anotaste, sin fechas ni ubicación. Quien lo abra puede sumarlas a su propia libreta."}</p>
        </div>
      </div>
    </section>
  );
}

/** Vista de solo lectura de una libreta recibida por enlace. */
function LibretaCompartida({ c, porSlug, cerrar }: { c: NonNullable<ReturnType<typeof deURLLibreta>>; porSlug: Map<string, Ave>; cerrar: () => void }) {
  const mia = useLibreta().aves;
  const [hecho, setHecho] = useState("");
  const slugs = [...new Set([...c.v, ...c.o])];
  const nuevas = slugs.filter((s) => !mia[s]);
  const sumar = () => {
    for (const s of nuevas) { if (c.v.includes(s)) alternarMarca(s, "visto"); if (c.o.includes(s)) alternarMarca(s, "oido"); }
    setHecho(`Se sumaron ${nuevas.length} especies a tu libreta, con la fecha de hoy.`);
  };
  return (
    <div className="libreta">
      <div className="aviso libreta__ajena">
        <Icono nombre="libro" tam={18} />
        <span>Estás viendo {c.de ? <>la libreta de <b>{c.de}</b></> : "una libreta compartida"}: {slugs.length} especies ({c.v.length} vistas, {c.o.length} escuchadas).</span>
      </div>
      <ul className="libreta__lista" style={{ marginTop: "var(--esp-4)" }}>
        {slugs.map((s) => { const e = porSlug.get(s)!; return (
          <li key={s}>
            <Foto e={e} />
            <span className="libreta__nombre"><Link href={`/especies/${s}/`}>{e.nombre}</Link>
              <small>{[c.v.includes(s) && "vista", c.o.includes(s) && "escuchada"].filter(Boolean).join(" y ")}{mia[s] ? " · también en tu libreta" : ""}</small></span>
          </li>); })}
      </ul>
      <div className="libreta__acciones" style={{ marginTop: "var(--esp-5)" }}>
        {nuevas.length > 0 && !hecho && <button type="button" className="btn btn--primario" onClick={sumar}>Sumar {nuevas.length} a mi libreta</button>}
        <button type="button" className="btn btn--secundario" onClick={cerrar}>Ver mi libreta</button>
      </div>
      <p className="pie" role="status">{hecho}</p>
    </div>
  );
}
