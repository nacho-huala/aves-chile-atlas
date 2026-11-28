"use client";
// Compartir Mi libreta: enlace de solo lectura (?de=&v=&o=) e imagen 1080×1350 para redes, dibujada en el navegador.
import type { Libreta } from "@/lib/libreta";

export interface AveImagen { slug: string; nombre: string; visto: boolean; oido: boolean }

/** Enlace de solo lectura: listas de slugs vistos (v) y escuchados (o), y un nombre opcional (de). Sin fechas. */
export function urlLibreta(l: Libreta, nombre: string) {
  const p = new URLSearchParams();
  if (nombre.trim()) p.set("de", nombre.trim().slice(0, 40));
  const v = Object.entries(l.aves).filter(([, r]) => r.visto).map(([s]) => s);
  const o = Object.entries(l.aves).filter(([, r]) => r.oido).map(([s]) => s);
  if (v.length) p.set("v", v.join(","));
  if (o.length) p.set("o", o.join(","));
  return `${window.location.origin}/libreta/?${p.toString().replace(/%2C/g, ",")}`;
}

export function deURLLibreta(validos: Set<string>) {
  const p = new URLSearchParams(window.location.search);
  if (!p.has("v") && !p.has("o")) return null;
  const lista = (k: string) => (p.get(k) ?? "").split(",").filter((s) => validos.has(s));
  return { de: (p.get("de") ?? "").slice(0, 40), v: lista("v"), o: lista("o") };
}

const C = { fondo: "#e9e7dc", sup: "#f4f2ea", hund: "#dfddd0", texto: "#22261c", suave: "#595d4e", foco: "#7a2638", sol: "#8c6418", linea: "#bdbaa9", musgo: "#788445" };
const DISP = '"Fraunces Variable", Georgia, serif', SANS = '"Hanken Grotesk Variable", system-ui, sans-serif';

function cargar(url: string, ms = 5000): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const im = new Image(); const t = setTimeout(() => res(null), ms);
    im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); res(null); }; im.src = url;
  });
}
function recortar(ctx: CanvasRenderingContext2D, t: string, ancho: number) {
  if (ctx.measureText(t).width <= ancho) return t;
  let s = t; while (s.length > 1 && ctx.measureText(`${s}…`).width > ancho) s = s.slice(0, -1);
  return `${s}…`;
}

/** Tarjeta vertical: título, cifras y hasta 12 aves (las más recientes primero) con foto local. */
export async function dibujarLibreta(o: { nombre: string; total: number; aves: AveImagen[] }): Promise<Blob> {
  await document.fonts?.ready;
  const W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = C.fondo; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.sup; ctx.beginPath(); ctx.roundRect(40, 40, W - 80, H - 80, 28); ctx.fill();
  const vistas = o.aves.filter((a) => a.visto).length, oidas = o.aves.filter((a) => a.oido).length;

  ctx.fillStyle = C.sol; ctx.font = `600 24px ${SANS}`; ctx.fillText("MI LIBRETA DE AVES · CHILE", 84, 112);
  ctx.fillStyle = C.texto; ctx.font = `500 64px ${DISP}`;
  ctx.fillText(recortar(ctx, o.nombre.trim() ? `La libreta de ${o.nombre.trim()}` : "Mi libreta de aves", W - 168), 84, 190);
  // cifras
  const cif = [[String(o.aves.length), `especies de ${o.total}`], [String(vistas), "vistas"], [String(oidas), "escuchadas"]];
  cif.forEach(([n, t], i) => {
    const x = 84 + i * 310;
    ctx.fillStyle = C.foco; ctx.font = `500 88px ${DISP}`; ctx.fillText(n, x, 310);
    ctx.fillStyle = C.suave; ctx.font = `500 26px ${SANS}`; ctx.fillText(t, x + 4, 352);
  });
  // barra de avance
  ctx.fillStyle = C.hund; ctx.beginPath(); ctx.roundRect(84, 384, W - 168, 14, 7); ctx.fill();
  ctx.fillStyle = C.foco; ctx.beginPath(); ctx.roundRect(84, 384, Math.max(14, (W - 168) * (o.aves.length / o.total)), 14, 7); ctx.fill();

  // grilla 4 × 3 de aves con foto
  const mostrar = o.aves.slice(0, 12);
  const [fotos, logo] = await Promise.all([Promise.all(mostrar.map((a) => cargar(`/fotos/${a.slug}.jpg`))), cargar("/brand/logo-dia.svg")]);
  const COL = 4, CW = (W - 168) / COL, R = 70, Y0 = 450;
  mostrar.forEach((a, i) => {
    const cx = 84 + (i % COL) * CW + CW / 2, cy = Y0 + Math.floor(i / COL) * 228 + R;
    const im = fotos[i];
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.closePath();
    if (im) { ctx.clip(); const m = Math.min(im.width, im.height); ctx.drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, cx - R, cy - R, R * 2, R * 2); }
    else { ctx.fillStyle = C.hund; ctx.fill(); ctx.fillStyle = C.sol; ctx.font = `600 56px ${DISP}`; ctx.textAlign = "center"; ctx.fillText(a.nombre[0], cx, cy + 20); }
    ctx.restore();
    ctx.strokeStyle = C.sup; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
    // marca: ojo (vista) y/o nota (escuchada)
    const marca = [a.visto ? "vista" : "", a.oido ? "escuchada" : ""].filter(Boolean).join(" · ");
    ctx.textAlign = "center";
    ctx.fillStyle = C.texto; ctx.font = `600 24px ${SANS}`; ctx.fillText(recortar(ctx, a.nombre, CW - 16), cx, cy + R + 36);
    ctx.fillStyle = C.foco; ctx.font = `500 19px ${SANS}`; ctx.fillText(marca, cx, cy + R + 62);
    ctx.textAlign = "left";
  });
  if (o.aves.length > 12) { ctx.fillStyle = C.suave; ctx.font = `500 24px ${SANS}`; ctx.fillText(`y ${o.aves.length - 12} especies más`, 84, Y0 + 3 * 228 + 10); }
  if (!o.aves.length) { ctx.fillStyle = C.suave; ctx.font = `400 30px ${SANS}`; ctx.fillText("Todavía en blanco. ¡La primera salida está por venir!", 84, Y0 + 60); }

  // pie
  const PY = H - 150;
  ctx.strokeStyle = C.linea; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(84, PY); ctx.lineTo(W - 84, PY); ctx.stroke();
  if (logo) { const lh = 56, lw = (logo.width / logo.height) * lh; ctx.drawImage(logo, 76, PY + 22, lw, lh); }
  ctx.fillStyle = C.suave; ctx.font = `500 22px ${SANS}`; ctx.textAlign = "right";
  ctx.fillText("aves-chile-atlas.vercel.app/libreta", W - 84, PY + 50);
  ctx.font = `400 17px ${SANS}`; ctx.fillText("Datos: eBird Chile 2019–2025 · fotos: iNaturalist y Wikimedia Commons (CC)", W - 84, PY + 80);
  ctx.textAlign = "left";
  return new Promise((res) => cv.toBlob((b) => res(b!), "image/png"));
}
