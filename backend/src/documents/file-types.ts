/** PDF, JPG, PNG and DOCX only, judged by content as well as by name. */
import { BadRequestException } from "@nestjs/common";

export interface UploadedBytes {
  originalname: string;
  buffer: Buffer;
  size: number;
}

const kinds = [
  {
    names: ["pdf"],
    type: "pdf",
    mimeType: "application/pdf",
    matches: (b: Buffer) => b.subarray(0, 5).toString() === "%PDF-",
  },
  {
    names: ["png"],
    type: "image",
    mimeType: "image/png",
    matches: (b: Buffer) =>
      b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a",
  },
  {
    names: ["jpg", "jpeg"],
    type: "image",
    mimeType: "image/jpeg",
    matches: (b: Buffer) => b.subarray(0, 3).toString("hex") === "ffd8ff",
  },
  {
    names: ["docx"],
    type: "docx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    matches: (b: Buffer) =>
      b.subarray(0, 4).toString("hex") === "504b0304" && b.includes("word/"),
  },
];

export function inspect(file: UploadedBytes | undefined) {
  if (!file?.size) throw new BadRequestException("Choose a file to upload.");
  // Browsers send the name as UTF-8 which arrives read as Latin-1.
  const fileName = Buffer.from(file.originalname, "latin1")
    .toString("utf8")
    // biome-ignore lint/suspicious/noControlCharactersInRegex: they are what is removed.
    .replace(/[\\/\u0000-\u001f"]/g, "_")
    .slice(-150);
  const extension = fileName.split(".").pop()!.toLowerCase();
  const kind = kinds.find((k) => k.names.includes(extension));
  if (!kind?.matches(file.buffer))
    throw new BadRequestException(
      "Only PDF, JPG, PNG and DOCX files are accepted.",
    );
  return { fileName, extension, type: kind.type, mimeType: kind.mimeType };
}
