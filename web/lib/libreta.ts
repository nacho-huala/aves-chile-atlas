"use client";
// Mi libreta: aves vistas u oídas, guardadas solo en este navegador (localStorage). Sin cuentas ni servidor.
// Formato estable y exportable: { v: 1, aves: { [slug]: { visto?: "AAAA-MM-DD", oido?: "AAAA-MM-DD" } } }
import { useSyncExternalStore } from "react";

export type Marca = "visto" | "oido";
export interface Registro { visto?: string; oido?: string }
export interface Libreta { v: 1; aves: Record<string, Registro> }

const CLAVE = "atlas-libreta";
const VACIA: Libreta = { v: 1, aves: {} };
const EVENTO = "atlas-libreta";
let cache: { txt: string | null; val: Libreta } = { txt: null, val: VACIA };

function leer(): Libreta {
  let txt: string | null = null;
  try { txt = localStorage.getItem(CLAVE); } catch { return VACIA; }
  if (txt === cache.txt) return cache.val; // misma referencia mientras no cambie (requisito de useSyncExternalStore)
  let val = VACIA;
  try { const d = txt ? JSON.parse(txt) : null; if (d && d.v === 1 && typeof d.aves === "object") val = d; } catch { /* datos dañados: se ignoran */ }
  cache = { txt, val };
  return val;
}

function guardar(l: Libreta) {
  try { localStorage.setItem(CLAVE, JSON.stringify(l)); } catch { /* modo privado o sin espacio */ }
  window.dispatchEvent(new Event(EVENTO));
}

function suscribir(cb: () => void) {
  const f = (e: Event) => { if (!(e instanceof StorageEvent) || e.key === CLAVE) cb(); };
  window.addEventListener("storage", f); // otras pestañas
  window.addEventListener(EVENTO, f); // esta pestaña
  return () => { window.removeEventListener("storage", f); window.removeEventListener(EVENTO, f); };
}

export function useLibreta() {
  return useSyncExternalStore(suscribir, leer, () => VACIA);
}

const hoy = () => new Date().toISOString().slice(0, 10);

/** Marca o desmarca «la vi» / «la escuché». Si no queda ninguna marca, la especie sale de la libreta. */
export function alternarMarca(slug: string, m: Marca) {
  const l = leer();
  const r: Registro = { ...(l.aves[slug] ?? {}) };
  if (r[m]) delete r[m]; else r[m] = hoy();
  const aves = { ...l.aves };
  if (r.visto || r.oido) aves[slug] = r; else delete aves[slug];
  guardar({ v: 1, aves });
}

export function exportar(l: Libreta) {
  const blob = new Blob([JSON.stringify(l, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `mi-libreta-aves-${hoy()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Une un respaldo con lo que ya hay (no borra nada); devuelve cuántas especies trae el archivo. */
export async function importar(archivo: File, slugsValidos: Set<string>) {
  const d = JSON.parse(await archivo.text());
  if (!d || d.v !== 1 || typeof d.aves !== "object") throw new Error("formato");
  const l = leer(), aves = { ...l.aves };
  let n = 0;
  for (const [slug, r] of Object.entries(d.aves as Record<string, Registro>)) {
    if (!slugsValidos.has(slug)) continue;
    const fecha = (x: unknown) => (typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : undefined);
    const nuevo: Registro = { ...(aves[slug] ?? {}) };
    if (fecha(r.visto)) nuevo.visto = nuevo.visto ?? fecha(r.visto);
    if (fecha(r.oido)) nuevo.oido = nuevo.oido ?? fecha(r.oido);
    if (nuevo.visto || nuevo.oido) { aves[slug] = nuevo; n++; }
  }
  guardar({ v: 1, aves });
  return n;
}

export function vaciar() { guardar({ v: 1, aves: {} }); }
