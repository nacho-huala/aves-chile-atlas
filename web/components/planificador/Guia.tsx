"use client";
// Guía paso a paso del planificador: oscurece la página, resalta un elemento por paso y espera a que la persona actúe.
// Cada paso puede hacerse a mano o con «Hazlo por mí», que envía una orden al planificador (evento «atlas-guia»).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export type OrdenGuia = { accion: "origen"; valor: string } | { accion: "modo"; valor: "cerca" | "lista" } | { accion: "agregar" } | { accion: "sitio" };
export const ordenar = (o: OrdenGuia) => window.dispatchEvent(new CustomEvent<OrdenGuia>("atlas-guia", { detail: o }));

interface Paso {
  sel: string; t: string; d: string;
  /** condición sobre la página para dar el paso por hecho (si no hay, se avanza con «Siguiente») */
  hecho?: () => boolean;
  accion?: { t: string; o: OrdenGuia | (() => void) };
}
const $ = (s: string) => document.querySelector<HTMLElement>(s);

const PASOS: Paso[] = [
  { sel: ".plan-origen", t: "1 · ¿Desde dónde sales?", d: "Usa tu ubicación o escribe una comuna. Puede ser donde estás o adonde vas a viajar.",
    hecho: () => !!$("[aria-labelledby='paso1'] .pie b"), accion: { t: "Probar con Puerto Montt", o: { accion: "origen", valor: "Puerto Montt" } } },
  { sel: ".plan-radio", t: "¿Hasta dónde vas?", d: "Elige la distancia máxima. Con 150 km verás sitios a una salida de un día." },
  { sel: ".segmentado", t: "2 · ¿Qué quieres hacer?", d: "«Ver qué hay cerca» muestra los sitios clave y qué aves esperar. «Buscar especies» arma una ruta para tu lista. Partamos por lo cercano.",
    hecho: () => $(".segmentado [aria-selected='true']")?.textContent?.includes("cerca") ?? false, accion: { t: "Ver qué hay cerca", o: { accion: "modo", valor: "cerca" } } },
  { sel: ".plan-sitios", t: "Los sitios más cercanos", d: "Son Áreas Clave para la Biodiversidad con datos de eBird, ordenadas por distancia. Toca uno para ver su ficha." },
  { sel: ".plan-aves", t: "Qué aves esperar", d: "«8 de cada 10 salidas» quiere decir que la especie se registró en 8 de cada 10 salidas completas a ese sitio. Toca + para sumar una a tu lista.",
    hecho: () => !!$(".plan-aves button.mas[aria-pressed='true']"), accion: { t: "Agregar la primera", o: { accion: "agregar" } } },
  { sel: ".segmentado", t: "Ahora, tu lista", d: "Cambia a «Buscar especies concretas»: el Atlas busca la menor cantidad de paradas para verlas.",
    hecho: () => $(".segmentado [aria-selected='true']")?.textContent?.includes("especies") ?? false, accion: { t: "Ir a mi lista", o: { accion: "modo", valor: "lista" } } },
  { sel: ".plan-resumen", t: "3 · Tu plan", d: "Paradas, kilómetros en línea recta y cuántas especies tienen buena opción de aparecer." },
  { sel: ".elegir-paradas", t: "Elige tus paradas", d: "No tienes que ir a todas. Marca solo los lugares que quieras visitar y el plan se recalcula." },
  { sel: ".compartir", t: "Llévate el plan", d: "Descarga la imagen, copia el enlace, abre la ruta en Google Maps o agrégala al calendario. ¡Buena salida!" },
];

export function Guia({ activa, cerrar }: { activa: boolean; cerrar: (hecha: boolean) => void }) {
  const [n, setN] = useState(0);
  const [caja, setCaja] = useState<DOMRect | null>(null);
  const [listo, setListo] = useState(false);
  const tarjeta = useRef<HTMLDivElement>(null);
  const paso = PASOS[n];

  // sigue la posición del elemento resaltado (cambia con el scroll, el tamaño y el contenido)
  const medir = useCallback(() => {
    const el = paso ? $(paso.sel) : null;
    setCaja(el ? el.getBoundingClientRect() : null);
    setListo(paso?.hecho ? paso.hecho() : true);
  }, [paso]);
  useLayoutEffect(() => {
    if (!activa || !paso) return;
    let el = $(paso.sel), intentos = 0;
    const ir = () => { el = $(paso.sel); if (el) el.scrollIntoView({ behavior: "smooth", block: window.matchMedia("(max-width: 760px)").matches ? "start" : "center" }); else if (intentos++ < 20) setTimeout(ir, 150); };
    ir();
    medir();
    const t = setInterval(medir, 250);
    window.addEventListener("resize", medir); window.addEventListener("scroll", medir, { passive: true });
    return () => { clearInterval(t); window.removeEventListener("resize", medir); window.removeEventListener("scroll", medir); };
  }, [activa, paso, medir]);
  useEffect(() => { if (activa) tarjeta.current?.focus(); }, [activa, n]);
  useEffect(() => {
    if (!activa) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") cerrar(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [activa, cerrar]);
  if (!activa || !paso) return null;

  const ultimo = n === PASOS.length - 1;
  const hacer = () => { const o = paso.accion!.o; if (typeof o === "function") o(); else ordenar(o); };
  const m = 8; // margen del recuadro resaltado
  const r = caja ? { x: caja.left - m, y: caja.top - m, w: caja.width + 2 * m, h: caja.height + 2 * m } : null;
  // la tarjeta va bajo el elemento si cabe; si no, arriba; en celulares, fija abajo
  const vh = typeof window !== "undefined" ? window.innerHeight : 800, vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const ANCHO = 440, alto = tarjeta.current?.offsetHeight ?? 230;
  let estilo: React.CSSProperties = { top: "40%" };
  if (r) {
    if (r.y + r.h + alto + 12 < vh) estilo = { top: r.y + r.h + 12 }; // debajo
    else if (r.y - alto - 12 > 0) estilo = { top: r.y - alto - 12 }; // encima
    // elemento muy alto: la tarjeta va al costado con más espacio, para no taparlo
    else if (r.x > ANCHO + 24) estilo = { top: 96, left: r.x - ANCHO - 16, transform: "none" };
    else if (vw - (r.x + r.w) > ANCHO + 24) estilo = { top: 96, left: r.x + r.w + 16, transform: "none" };
    else estilo = { top: Math.max(12, vh - alto - 12) };
  }

  return (
    <div className="guia" role="dialog" aria-modal="false" aria-labelledby="guia-t" aria-describedby="guia-d">
      {r ? <div className="guia__foco" style={{ left: r.x, top: r.y, width: r.w, height: r.h }} aria-hidden="true" /> : <div className="guia__velo" aria-hidden="true" />}
      <div ref={tarjeta} tabIndex={-1} className="guia__tarjeta" style={estilo}>
        <p className="guia__paso">Paso {n + 1} de {PASOS.length}</p>
        <h2 id="guia-t">{paso.t}</h2>
        <p id="guia-d">{paso.d}</p>
        {paso.hecho && <p className="guia__estado" role="status">{listo ? "✓ ¡Listo!" : "Hazlo en la página o usa el botón."}</p>}
        <div className="guia__acciones">
          {paso.accion && !listo && <button type="button" className="btn btn--secundario" onClick={hacer}>{paso.accion.t}</button>}
          <span className="guia__espacio" />
          {n > 0 && <button type="button" className="guia__link" onClick={() => setN(n - 1)}>Atrás</button>}
          <button type="button" className="btn btn--primario" disabled={!listo} onClick={() => (ultimo ? cerrar(true) : setN(n + 1))}>{ultimo ? "Terminar" : "Siguiente"}</button>
        </div>
        <button type="button" className="guia__cerrar" onClick={() => cerrar(false)} aria-label="Salir de la guía">Salir</button>
        <div className="guia__puntos" aria-hidden="true">{PASOS.map((_, k) => <i key={k} data-on={k === n} data-ok={k < n} />)}</div>
      </div>
    </div>
  );
}
