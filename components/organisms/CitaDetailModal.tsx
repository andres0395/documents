"use client";

import Link from "next/link";
import Image from "next/image";
import { Badge } from "@/components/atoms/Badge";
import { Modal } from "@/components/atoms/Modal";
import { formatCitaFecha, formatCitaFechaCorta } from "@/lib/date";
import type { CitaView } from "@/types/cita";

interface CitaDetailModalProps {
  cita: CitaView | null;
  open: boolean;
  onClose: () => void;
}

function isPast(cita: CitaView): boolean {
  const citaDate = new Date(cita.fecha);
  const [hh, mm] = cita.hora.split(":").map(Number);
  if (hh === undefined || mm === undefined) return citaDate.getTime() < Date.now();
  citaDate.setHours(hh, mm, 0, 0);
  return citaDate.getTime() < Date.now();
}


export function CitaDetailModal({ cita, open, onClose }: CitaDetailModalProps) {
  if (!cita) return null;

  const past = isPast(cita);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={cita.nombre}
      description={formatCitaFecha(cita.fecha)}
      size="lg"
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-2">
          {past ? (
            <Badge tone="neutral">Pasada</Badge>
          ) : (
            <Badge tone="emerald">Próxima</Badge>
          )}
        </div>

        { cita.archivoUrl ? (
          <div className="overflow-hidden rounded-md border border-zinc-800 bg-black">
            <Image
              src={cita.archivoUrl!}
              alt={cita.archivoNombre ?? cita.nombre}
              width={1024}
              height={768}
              className="block h-auto max-h-[60vh] w-full object-contain"
              unoptimized
            />
          </div>
        ) : (
          <div className="rounded-md border border-dashed border-zinc-800 bg-zinc-900/40 p-4 text-sm text-zinc-500">
            Sin archivo adjunto.
          </div>
        )}

        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
          {cita.archivoNombre ? (
            <div className="sm:col-span-2">
              <dt className="text-xs uppercase tracking-wide text-zinc-500">Archivo</dt>
              <dd className="text-sm text-zinc-200">{cita.archivoNombre}</dd>
            </div>
          ) : null}
        </dl>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-zinc-800 pt-4">
          <Link
            href={`/citas/${cita.id}`}
            className="inline-flex h-9 items-center justify-center rounded-md border border-zinc-700 bg-zinc-800 px-4 text-sm font-medium text-zinc-100 transition-colors hover:bg-zinc-700"
          >
            Editar cita
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center rounded-md bg-indigo-500 px-4 text-sm font-medium text-white transition-colors hover:bg-indigo-400"
          >
            Cerrar
          </button>
        </div>
      </div>
    </Modal>
  );
}