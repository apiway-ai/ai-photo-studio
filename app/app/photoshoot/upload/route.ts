/**
 * POST /app/photoshoot/upload (multipart, field `file`) — the customer's product photo, kept by Apiway for good and
 * added to their studio. A route, not a server action: a phone photo is over a server action's 1 MB.
 */
import { NextResponse } from "next/server";

import { apiway } from "@/apiway-kit/sdk";
import { currentUser } from "@/lib/app-auth/session";
import { addItem } from "@/lib/studio/store";

const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "signed-out" }, { status: 401 });
  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File) || !TYPES.has(file.type) || file.size > 15 * 1024 * 1024) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try {
    const kept = await apiway.files.upload({ name: file.name, contentType: file.type as "image/jpeg", base64: Buffer.from(await file.arrayBuffer()).toString("base64") });
    await addItem(user.accountId, { fileId: kept.id, kind: "photo", url: kept.url });
    return NextResponse.json({ fileId: kept.id, url: kept.url });
  } catch (e) {
    await apiway.reportError(e, { path: "/app/photoshoot/upload" });
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
