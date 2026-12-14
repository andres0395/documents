import { citaRepository } from "@/repositories/citas";
import { cloudflareR2 } from "@/services/cloudflare-r2";
import type { Cita, CreateCitaInput, CitaListFilters } from "@/types/cita";

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface CitaFormPayload {
  nombre: string;
  fecha: Date;
  hora: string;
  lugar: string;
  file?: {
    buffer: Buffer;
    filename: string;
    mimeType: string;
  };
}

function safeFileBaseName(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "cita";
  return trimmed.replace(/[\\/:*?"<>|]/g, "-").slice(0, 80);
}

// function buildDriveFolderName(nombre: string): string {
//   return safeFileBaseName(nombre);
// }

function buildR2FolderName(nombre: string): string {
  return safeFileBaseName(nombre);
}

const NOT_FOUND_ERROR = "La cita no existe o no te pertenece";
export const CITA_NOT_FOUND_ERROR = NOT_FOUND_ERROR;

export const citaService = {
  async list(userId: string): Promise<Cita[]> {
    return citaRepository.list(userId);
  },

  async listPaginated(
    userId: string,
    filters: CitaListFilters,
    offset: number,
    limit: number,
  ): Promise<{ data: Cita[]; total: number }> {
    return citaRepository.findManyPaginated(userId, filters, offset, limit);
  },

  async findById(id: string, userId: string): Promise<Cita | null> {
    return citaRepository.findById(id, userId);
  },

  async create(
    userId: string,
    payload: CitaFormPayload,
    email: string,
  ): Promise<ServiceResult<Cita>> {
    if (!payload.nombre.trim()) {
      return { ok: false, error: "El nombre de la cita es obligatorio" };
    }
    if (!payload.lugar.trim()) {
      return { ok: false, error: "El lugar es obligatorio" };
    }
    if (!payload.hora.trim()) {
      return { ok: false, error: "La hora es obligatoria" };
    }

    let archivoUrl: string | null = null;
    let archivoId: string | null = null;
    let archivoNombre: string | null = null;
    let archivoMime: string | null = null;

    if (payload.file) {
      try {
        const uploaded = await cloudflareR2.uploadAppointmentFile({
          folderName: buildR2FolderName(email),
          file: {
            buffer: payload.file.buffer,
            filename: payload.file.filename,
            mimeType: payload.file.mimeType,
          },
        });
        archivoUrl = uploaded.url;
        archivoId = uploaded.key;
        archivoNombre = uploaded.fileName;
        archivoMime = uploaded.mimeType;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Error al subir el archivo a R2";
        return { ok: false, error: message };
      }
    }

    const input: CreateCitaInput = {
      nombre: payload.nombre.trim(),
      fecha: payload.fecha,
      hora: payload.hora,
      lugar: payload.lugar.trim(),
      archivoUrl,
      archivoId,
      archivoNombre,
      archivoMime,
    };

    const cita = await citaRepository.create({ ...input, userId });
    return { ok: true, data: cita };
  },

  async update(
    userId: string,
    payload: CitaFormPayload & { id: string },
    email: string,
  ): Promise<ServiceResult<Cita>> {
    const existing = await citaRepository.findById(payload.id, userId);
    if (!existing) {
      return { ok: false, error: NOT_FOUND_ERROR };
    }

    if (!payload.nombre.trim()) {
      return { ok: false, error: "El nombre de la cita es obligatorio" };
    }
    if (!payload.lugar.trim()) {
      return { ok: false, error: "El lugar es obligatorio" };
    }
    if (!payload.hora.trim()) {
      return { ok: false, error: "La hora es obligatoria" };
    }

    let archivoUrl: string | null | undefined = undefined;
    let archivoId: string | null | undefined = undefined;
    let archivoNombre: string | null | undefined = undefined;
    let archivoMime: string | null | undefined = undefined;

    if (payload.file) {
      try {
        const uploaded = await cloudflareR2.uploadAppointmentFile({
          folderName: buildR2FolderName(email),
          file: {
            buffer: payload.file.buffer,
            filename: payload.file.filename,
            mimeType: payload.file.mimeType,
          },
        });
        archivoUrl = uploaded.url;
        archivoId = uploaded.key;
        archivoNombre = uploaded.fileName;
        archivoMime = uploaded.mimeType;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Error al subir el archivo a R2";
        return { ok: false, error: message };
      }
    }

    const cita = await citaRepository.update(payload.id, userId, {
      nombre: payload.nombre.trim(),
      fecha: payload.fecha,
      hora: payload.hora,
      lugar: payload.lugar.trim(),
      archivoUrl,
      archivoId,
      archivoNombre,
      archivoMime,
    });
    return { ok: true, data: cita };
  },

  async delete(id: string, userId: string): Promise<ServiceResult<true>> {
    const existing = await citaRepository.findById(id, userId);
    if (!existing) {
      return { ok: false, error: NOT_FOUND_ERROR };
    }
    await citaRepository.delete(id, userId);
    return { ok: true, data: true };
  },
};
