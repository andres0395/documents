import { cloudflareR2Service } from "@/lib/cloudflare-r2/service";

export interface UploadedFile {
  key: string;
  fileName: string;
  url: string;
  mimeType: string;
}

export class CloudflareR2UploadError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "CloudflareR2UploadError";
  }
}

/**
 * Thin wrapper over the raw cloudflareR2Service. Translates infra-level
 * exceptions into a domain-level error so callers (services) don't depend
 * on the lib layer.
 */
export const cloudflareR2 = {
  async uploadAppointmentFile(params: {
    folderName: string;
    file: { buffer: Buffer; filename: string; mimeType?: string };
  }): Promise<UploadedFile> {
    try {
      const contentType =
        params.file.mimeType && params.file.mimeType.trim().length > 0
          ? params.file.mimeType
          : "application/octet-stream";

      const result = await cloudflareR2Service.uploadClientDocument({
        clientFolderName: params.folderName,
        document: params.file.buffer,
        documentFilename: params.file.filename,
        contentType,
      });
      return {
        key: result.key,
        fileName: result.fileName,
        url: result.url,
        mimeType: result.contentType,
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Error desconocido al subir a R2";
      throw new CloudflareR2UploadError(message, err);
    }
  },
};