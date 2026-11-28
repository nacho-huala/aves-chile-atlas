"use client";
import { alternarMarca, useLibreta } from "@/lib/libreta";
import { Icono } from "@/components/Icono";

const fecha = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" });

/** Botones «La vi» y «La escuché» de Mi libreta. `compacto` los deja solo con ícono (listas). */
export function MarcarAve({ slug, nombre, compacto = false }: { slug: string; nombre: string; compacto?: boolean }) {
  const r = useLibreta().aves[slug] ?? {};
  const B = [
    { m: "visto" as const, t: "La vi", icono: "ojo" },
    { m: "oido" as const, t: "La escuché", icono: "canto" },
  ];
  return (
    <span className={`marcar${compacto ? " marcar--compacto" : ""}`} role="group" aria-label={`Mi libreta: ${nombre}`}>
      {B.map((b) => (
        <button key={b.m} type="button" className="marcar__btn" aria-pressed={!!r[b.m]} onClick={() => alternarMarca(slug, b.m)}
          title={r[b.m] ? `${b.t} · anotada el ${fecha(r[b.m]!)} (toca para quitar)` : `${b.t}: anotar en Mi libreta`}
          aria-label={compacto ? `${b.t}: ${nombre}` : undefined}>
          <Icono nombre={b.icono} tam={compacto ? 15 : 17} />{!compacto && <span>{b.t}{r[b.m] ? " ✓" : ""}</span>}
        </button>
      ))}
    </span>
  );
}
