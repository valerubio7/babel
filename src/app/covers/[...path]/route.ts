import { getSession } from "@/lib/auth";
import { InvalidPathError, readFile } from "@/lib/storage";

const notFound = () => new Response("Not found", { status: 404 });

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 }); // an image never redirects
  const { path } = await params;
  // Another user's file looks exactly like a missing one.
  if (path[0] !== session.user.id) return notFound();
  const bytes = await readFile(path).catch((error) => {
    if (error instanceof InvalidPathError) return null;
    throw error;
  });
  if (!bytes) return notFound();
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
