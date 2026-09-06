"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Badge } from "@/components/atoms/Badge";
import { CitaDetailModal } from "@/components/organisms/CitaDetailModal";
import { DeleteCitaButton } from "@/components/molecules/DeleteCitaButton";
import { formatCitaFecha, formatCitaFechaCorta } from "@/lib/date";
import type { CitaView } from "@/types/cita";

interface AppointmentCardProps {
  cita: CitaView;
  /**
   * Forwarded to the DeleteCitaButton so the explorer can remove the
   * card optimistically. Marked optional so the card still works in
   * contexts that don't care (e.g. SSR-only previews in the future).
   */
  onDeleted?: (citaId: string) => void;
}

function isPast(cita: CitaView): boolean {
  const citaDate = new Date(cita.fecha);
  const [hh, mm] = cita.hora.split(":").map(Number);
  if (hh === undefined || mm === undefined) return citaDate.getTime() < Date.now();
  citaDate.setHours(hh, mm, 0, 0);
  return citaDate.getTime() < Date.now();
}

function looksLikeImage(mime: string | null | undefined): boolean {
  return typeof mime === "string" && mime.startsWith("image/");
}

export function AppointmentCard({ cita, onDeleted }: AppointmentCardProps) {
  const past = isPast(cita);
  const [open, setOpen] = useState(false);
  const hasImagePreview = Boolean(cita.archivoUrl) && looksLikeImage(cita.archivoMime);

  return (
    <article className="group relative flex flex-col gap-4 rounded-lg border border-zinc-800 bg-zinc-900/60 p-5 transition-colors hover:border-zinc-700 hover:bg-zinc-900">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-semibold text-zinc-100">
              {cita.nombre}
            </h3>
            {past ? <Badge tone="neutral">Pasada</Badge> : <Badge tone="emerald">Próxima</Badge>}
          </div>
          <p className="text-xs text-zinc-500" title={formatCitaFecha(cita.fecha)}>
            {formatCitaFecha(cita.fecha)}
          </p>
        </div>
      </header>

      {hasImagePreview ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="block w-full overflow-hidden rounded-md border border-zinc-800 bg-black transition-colors hover:border-indigo-500"
          aria-label="Ver imagen adjunta"
        >
          <Image
            src={cita.archivoUrl!}
            alt={cita.archivoNombre ?? cita.nombre}
            width={640}
            height={160}
            className="block h-40 w-full object-cover"
            unoptimized
          />
        </button>
      ) : null}

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-xs uppercase tracking-wide text-zinc-500">Fecha</dt>
          <dd className="text-sm text-zinc-200">{formatCitaFechaCorta(cita.fecha)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-zinc-500">Hora</dt>
          <dd className="text-sm text-zinc-200">{cita.hora}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs uppercase tracking-wide text-zinc-500">Lugar</dt>
          <dd className="text-sm text-zinc-200">{cita.lugar}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs uppercase tracking-wide text-zinc-500">Archivo</dt>
          <dd className="text-sm text-zinc-200">
            {cita.archivoUrl ? (
              cita.archivoNombre ? (
                <span className="block truncate" title={cita.archivoNombre}>
                  {cita.archivoNombre}
                </span>
              ) : (
                <span className="text-zinc-500">Adjunto disponible</span>
              )
            ) : (
              <span className="text-zinc-500">Sin archivo adjunto</span>
            )}
          </dd>
        </div>
      </dl>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-4">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="text-sm font-medium text-indigo-300 hover:text-indigo-200"
        >
          Ver más →
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/citas/${cita.id}`}
            className="text-sm font-medium text-zinc-300 hover:text-zinc-100"
          >
            Editar
          </Link>
          <DeleteCitaButton
            citaId={cita.id}
            citaName={cita.nombre}
            onDeleted={onDeleted}
          />
        </div>
      </footer>

      <CitaDetailModal cita={cita} open={open} onClose={() => setOpen(false)} />
    </article>
  );
}