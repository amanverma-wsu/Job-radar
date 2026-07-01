import crypto from "node:crypto";

export function contentHash(parts: Array<string | null | undefined>): string {
  return crypto
    .createHash("sha1")
    .update(parts.map((p) => p ?? "").join("|"))
    .digest("hex");
}
