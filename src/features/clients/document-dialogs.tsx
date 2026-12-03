"use client";
import { CircleAlert, Upload } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { Dialog } from "@/components/ui/overlay";
import { toast, withToast } from "@/components/ui/toast";
import { acceptedFiles, documentGroups, maxFileMb } from "@/config/visa";
import { useSave } from "@/data";
import type { CrmDocument, ServiceCase, VisaRequirement } from "@/data/types";
import { fromDhakaInput } from "@/lib/format";
import { currentVersion, fileError, fileType } from "./files";

export function FilePicker({
  file,
  onPick,
  error,
}: {
  file?: File;
  onPick: (f?: File) => void;
  error?: string;
}) {
  return (
    <div>
      <label
        className="flex cursor-pointer flex-col items-center gap-1 rounded-card border border-dashed border-line-3 p-5 text-center hover:bg-pale"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          onPick(e.dataTransfer.files[0]);
        }}
      >
        <Upload className="size-6 text-navy" aria-hidden />
        <span className="font-semibold">
          {file ? file.name : "Choose a file or drop it here"}
        </span>
        <span className="text-xs text-ink-2">
          PDF, JPG, JPEG, PNG or DOCX, up to {maxFileMb} MB
        </span>
        <input
          type="file"
          accept={acceptedFiles}
          className="sr-only"
          onChange={(e) => onPick(e.target.files?.[0])}
        />
      </label>
      {error ? (
        <p
          role="alert"
          className="mt-1 flex items-center gap-1 text-[13px] text-danger"
        >
          <CircleAlert className="size-4" aria-hidden />
          {error}
        </p>
      ) : null}
    </div>
  );
}

const demoNote = (
  <Notice>
    The file stays in this browser tab so you can preview and download it. It is
    lost on reload; real storage comes with the backend.
  </Notice>
);

/** Upload a new document into one client's case, optionally against a checklist item. */
export function UploadDialog({
  item,
  requirements,
  requirementId,
  onClose,
}: {
  item: ServiceCase;
  requirements: VisaRequirement[];
  requirementId?: string;
  onClose: () => void;
}) {
  const save = useSave("documents");
  const [file, setFile] = useState<File>();
  const [need, setNeed] = useState(requirementId ?? "");
  const wanted = requirements.find((r) => r.id === need);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [expires, setExpires] = useState("");
  const [tried, setTried] = useState(false);
  const problem = fileError(file);

  const submit = async () => {
    setTried(true);
    if (!file || problem) return;
    const now = new Date().toISOString();
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    try {
      await withToast(
        save.mutateAsync({
          create: {
            leadId: item.leadId,
            clientId: item.clientId,
            caseId: item.id,
            requirementId: need || undefined,
            name: name.trim() || wanted?.label || file.name,
            category: category || wanted?.category || "Other",
            description: description.trim() || undefined,
            type: fileType(file.name) as CrmDocument["type"],
            sizeKb,
            status: "Submitted",
            expiresAt: expires ? fromDhakaInput(expires) : undefined,
            uploadedAt: now,
            uploadedBy: "You",
            uploadedVia: "Staff upload",
            versions: [
              {
                n: 1,
                fileName: file.name,
                sizeKb,
                at: now,
                by: "You",
                url: URL.createObjectURL(file),
              },
            ],
            comments: [],
            log: [{ at: now, by: "You", action: "Uploaded version 1" }],
          },
        }),
        "Document added",
      );
      onClose();
    } catch {
      // The toast explains; keep the dialog open.
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Upload document"
      description={`${item.serviceType}, ${item.country}`}
      wide
    >
      <div className="space-y-4">
        <FilePicker
          file={file}
          onPick={setFile}
          error={tried ? problem : file ? problem : ""}
        />
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-[13px] font-semibold">
            Checklist item
            <select
              className="control mt-1 font-normal"
              value={need}
              onChange={(e) => setNeed(e.target.value)}
            >
              <option value="">Other document (not on the checklist)</option>
              {requirements.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[13px] font-semibold">
            Category
            <select
              className="control mt-1 font-normal"
              value={category || wanted?.category || "Other"}
              onChange={(e) => setCategory(e.target.value)}
            >
              {documentGroups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label className="text-[13px] font-semibold">
            Document name
            <input
              className="control mt-1 font-normal"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={wanted?.label ?? file?.name ?? ""}
            />
          </label>
          <label className="text-[13px] font-semibold">
            Expiry date{" "}
            <span className="font-normal text-ink-2">(Optional)</span>
            <input
              type="date"
              className="control mt-1 font-normal"
              value={expires}
              onChange={(e) => setExpires(e.target.value)}
            />
          </label>
          <label className="text-[13px] font-semibold md:col-span-2">
            Description{" "}
            <span className="font-normal text-ink-2">(Optional)</span>
            <textarea
              rows={2}
              className="control mt-1 font-normal"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
        </div>
        {demoNote}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="secondary"
            onClick={() => void submit()}
            loading={save.isPending}
          >
            Upload
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/** Add a newer file to a document. Earlier versions are kept. */
export function ReplaceDialog({
  doc,
  onClose,
}: {
  doc: CrmDocument;
  onClose: () => void;
}) {
  const save = useSave("documents");
  const [file, setFile] = useState<File>();
  const [tried, setTried] = useState(false);
  const problem =
    fileError(file) ||
    (file && fileType(file.name) === "docx" && doc.type !== "docx"
      ? "Replace with the same kind of file, or a PDF or image"
      : "");

  const submit = async () => {
    setTried(true);
    if (!file || problem) return;
    const now = new Date().toISOString();
    const n = currentVersion(doc).n + 1;
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    // Earlier demo versions keep their own preview, whatever type the new file is.
    const versions = [
      ...doc.versions,
      {
        n,
        fileName: file.name,
        sizeKb,
        at: now,
        by: "You",
        url: URL.createObjectURL(file),
      },
    ];
    try {
      await withToast(
        save.mutateAsync({
          id: doc.id,
          patch: {
            versions,
            type: fileType(file.name) as CrmDocument["type"],
            sizeKb,
            status: "Submitted",
            uploadedAt: now,
            uploadedBy: "You",
            log: [
              { at: now, by: "You", action: `Replaced with version ${n}` },
              ...doc.log,
            ],
          },
        }),
        "New version saved",
      );
      onClose();
    } catch {
      toast("The file was not replaced.", true);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Replace document"
      description={`${doc.name}: version ${currentVersion(doc).n} is kept in the history`}
    >
      <div className="space-y-4">
        <FilePicker
          file={file}
          onPick={setFile}
          error={tried || file ? problem : ""}
        />
        {demoNote}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="secondary"
            onClick={() => void submit()}
            loading={save.isPending}
          >
            Save new version
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
