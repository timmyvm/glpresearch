import { readFile } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR, UPLOAD_NAME, UPLOAD_TYPES } from "@/lib/admin/uploads";

/**
 * Serves images saved by the local-disk fallback of /api/admin/upload, so `/api/uploads/<name>`
 * URLs already stored in the database keep working. Blob uploads are full URLs served by Vercel Blob.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  // Only names the upload route generates: no paths, no other file types.
  if (!UPLOAD_NAME.test(name)) return new Response("Not found", { status: 404 });

  const data = await readFile(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, name)).catch(() => null);
  if (!data) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": UPLOAD_TYPES[name.slice(name.lastIndexOf(".") + 1)],
      // Names are random and never reused, so the bytes behind a URL never change.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
