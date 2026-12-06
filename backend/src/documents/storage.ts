/** Where file contents live. The database holds only the key and a checksum. */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { ServiceUnavailableException } from "@nestjs/common";
import type { Env } from "../config/env.js";

export interface Storage {
  put(key: string, data: Buffer, mimeType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
}

export const STORAGE = Symbol("STORAGE");

class DiskStorage implements Storage {
  constructor(private readonly root: string) {}
  async put(key: string, data: Buffer) {
    const path = join(this.root, key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data, { flag: "wx" });
  }
  get(key: string) {
    return readFile(join(this.root, key));
  }
}

/** A private Supabase Storage bucket, reached only from the server. */
class SupabaseStorage implements Storage {
  constructor(private readonly env: Env) {}

  private async request(key: string, init: RequestInit) {
    const { supabaseUrl, supabaseBucket, supabaseKey } = this.env;
    const response = await fetch(
      `${supabaseUrl}/storage/v1/object/${supabaseBucket}/${key}`,
      {
        ...init,
        headers: {
          ...init.headers,
          apikey: supabaseKey,
          authorization: `Bearer ${supabaseKey}`,
        },
        signal: AbortSignal.timeout(30_000),
      },
    ).catch(() => undefined);
    if (!response?.ok)
      throw new ServiceUnavailableException("File storage is not available.");
    return response;
  }

  async put(key: string, data: Buffer, mimeType: string) {
    await this.request(key, {
      method: "POST",
      headers: { "content-type": mimeType },
      body: new Uint8Array(data),
    });
  }

  async get(key: string) {
    const response = await this.request(key, { method: "GET" });
    return Buffer.from(await response.arrayBuffer());
  }
}

export function createStorage(env: Env): Storage {
  return env.supabaseUrl && env.supabaseKey
    ? new SupabaseStorage(env)
    : new DiskStorage(join(env.dataDir, "files"));
}
