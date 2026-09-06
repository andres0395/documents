/**
 * Smoke test manual del convertidor de audio.
 *   pnpm tsx scripts/test-audio-converter.ts
 *
 * No es parte del flujo de CI; sólo sirve para verificar localmente
 * que FFmpeg estático funciona end-to-end.
 */
import { writeFileSync } from "node:fs";
import { convertAudioToMp3 } from "../services/audio-converter";

function generateWav(): Buffer {
  const sampleRate = 8000;
  const duration = 1;
  const samples = sampleRate * duration;
  const buf = Buffer.alloc(44 + samples * 2);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + samples * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(samples * 2, 40);

  for (let i = 0; i < samples; i++) {
    const t = i / sampleRate;
    const v = Math.sin(2 * Math.PI * 440 * t) * 0.5;
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }

  return buf;
}

async function main(): Promise<void> {
  const wav = generateWav();
  console.log(`WAV generado: ${wav.length} bytes`);

  const result = await convertAudioToMp3({
    buffer: wav,
    originalName: "test.wav",
    bitrateKbps: 128,
  });

  console.log(`MP3 generado: ${result.mp3Buffer.length} bytes`);
  console.log(`Output name:  ${result.outputName}`);
  console.log(
    `Primeros bytes: ${result.mp3Buffer.slice(0, 4).toString("hex")} (debería empezar con ID3 o 0xFFFB)`,
  );

  writeFileSync("/tmp/test-output.mp3", result.mp3Buffer);
  console.log("Archivo guardado en /tmp/test-output.mp3");
}

main().catch((err) => {
  console.error("FALLÓ:", err);
  process.exit(1);
});