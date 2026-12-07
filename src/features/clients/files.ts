import { toast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { maxFileMb } from "@/config/visa";
import { crm } from "@/data";
import type { CrmDocument, DocumentVersion } from "@/data/types";
import { makeZip, safeName, type ZipEntry } from "@/lib/zip";

export function fileType(name: string): CrmDocument["type"] | null {
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  if (extension === "pdf") return "pdf";
  if (["jpg", "jpeg", "png"].includes(extension)) return "image";
  return extension === "docx" ? "docx" : null;
}

export function fileError(file: File | undefined) {
  if (!file) return "Choose a file";
  if (!fileType(file.name)) return "Use a PDF, JPG, JPEG, PNG or DOCX file";
  if (file.size > maxFileMb * 1024 * 1024)
    return `The file is larger than ${maxFileMb} MB`;
  return "";
}

const samples = new Map<string, string>();

/** A tiny valid one-page PDF that says it is a sample. */
function samplePdf(title: string) {
  const text = title.replace(/[^A-Za-z0-9 .-]/g, " ");
  const stream = `BT /F1 20 Tf 50 760 Td (SAMPLE DOCUMENT) Tj /F1 13 Tf 0 -30 Td (${text}) Tj 0 -22 Td (Fictional content for demonstration only.) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => {
    const at = body.length;
    body += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return at;
  });
  const table = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF`;
  return URL.createObjectURL(new Blob([body], { type: "application/pdf" }));
}

function sampleImage(title: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 750;
  const c = canvas.getContext("2d");
  if (!c) return "";
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, 600, 750);
  c.fillStyle = "#e7e9f0";
  c.fillRect(180, 190, 240, 290);
  c.fillStyle = "#0f3f6b";
  c.textAlign = "center";
  c.font = "bold 34px sans-serif";
  c.fillText("SAMPLE IMAGE", 300, 100);
  c.font = "20px sans-serif";
  c.fillText(title.slice(0, 40), 300, 140);
  c.fillText("Fictional content for demonstration only", 300, 560);
  return canvas.toDataURL("image/png");
}

/** The address to show or download: the uploaded file, or a generated sample for demo records. */
export function versionUrl(doc: CrmDocument, version: DocumentVersion) {
  if (version.url) return version.url;
  if (doc.type === "docx") return "";
  const key = `${doc.id}-${version.n}`;
  let url = samples.get(key);
  if (!url) {
    const title = `${doc.name} - version ${version.n}`;
    url = doc.type === "pdf" ? samplePdf(title) : sampleImage(title);
    samples.set(key, url);
  }
  return url;
}

export async function download(doc: CrmDocument, version: DocumentVersion) {
  let url: string;
  try {
    url = await crm.actions.documentUrl(doc, version, "download");
  } catch (error) {
    toast(error instanceof Error ? error.message : "Download failed.", true);
    return false;
  }
  if (!url) {
    toast(
      "This demo record has no file behind it. Uploaded files can be downloaded.",
      true,
    );
    return false;
  }
  const link = document.createElement("a");
  link.href = url;
  // Generated image samples are PNG whatever the record says.
  link.download =
    !isLive && !version.url && doc.type === "image"
      ? version.fileName.replace(/\.jpe?g$/i, ".png")
      : version.fileName;
  link.click();
  return true;
}

export const currentVersion = (doc: CrmDocument) =>
  doc.versions.reduce((a, b) => (b.n > a.n ? b : a));

/**
 * Downloads the current version of each document in one zip, with a folder
 * per category. With a backend, every file read is recorded as usual.
 */
export async function downloadZip(docs: CrmDocument[], zipName: string) {
  const entries: ZipEntry[] = [];
  const used = new Set<string>();
  let missing = 0;
  for (const doc of docs) {
    const version = currentVersion(doc);
    try {
      const url = await crm.actions.documentUrl(doc, version, "download");
      if (!url) {
        missing++;
        continue;
      }
      const data = new Uint8Array(await (await fetch(url)).arrayBuffer());
      // Generated demo images are PNG whatever the record says.
      const fileName =
        !isLive && !version.url && doc.type === "image"
          ? version.fileName.replace(/\.jpe?g$/i, ".png")
          : version.fileName;
      const extension = fileName.includes(".")
        ? `.${fileName.split(".").pop()}`
        : "";
      const folder = safeName(doc.category || "Other");
      const base = safeName(doc.name);
      let path = `${folder}/${base}${extension}`;
      for (let n = 2; used.has(path.toLowerCase()); n++)
        path = `${folder}/${base} (${n})${extension}`;
      used.add(path.toLowerCase());
      entries.push({ path, data });
    } catch {
      missing++;
    }
  }
  if (!entries.length) {
    toast("None of these documents has a file to download.", true);
    return 0;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(makeZip(entries));
  link.download = `${safeName(zipName)}.zip`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  toast(
    missing
      ? `Zip of ${entries.length} files started. ${missing} had no file and were left out.`
      : `Zip of ${entries.length} files started`,
    !!missing,
  );
  return entries.length;
}
