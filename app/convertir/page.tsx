import { PageLayout } from "@/components/templates/PageLayout";
import { AudioConverterForm } from "@/components/organisms/AudioConverterForm";
import { requireSession } from "@/lib/auth/require-session";

export const dynamic = "force-dynamic";

export default async function ConvertirPage() {
  const session = await requireSession("/convertir");

  return (
    <PageLayout
      title="Convertir audio a MP3"
      description="Subí cualquier archivo de audio (WAV, M4A, OGG, FLAC, AAC, OPUS, WMA…) y descargá la versión MP3. El archivo no se guarda en ningún servidor."
      userLabel={session.email}
      userRole={session.role}
    >
      <div className="mx-auto max-w-2xl">
        <AudioConverterForm />
      </div>
    </PageLayout>
  );
}