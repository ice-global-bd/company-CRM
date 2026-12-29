"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, Upload } from "lucide-react";
import { type ReactNode, useEffect, useId, useState } from "react";
import { type Resolver, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { isLive } from "@/config/env";
import { cn } from "@/lib/format";
import { Button } from "./button";
import { DateField } from "./date-field";
import { Dialog } from "./overlay";

type Option = string | [value: string, label: string];

export interface FieldSpec {
  name: string;
  label: string;
  type?:
    | "text"
    | "textarea"
    | "select"
    | "combobox"
    | "date"
    | "datetime"
    | "number"
    | "email"
    | "tel"
    | "url"
    | "password"
    | "switch"
    | "radio"
    | "chips"
    | "file";
  options?: Option[];
  optional?: boolean;
  helper?: string;
  full?: boolean;
  /** A password that already exists: the rules for new ones do not apply. */
  existing?: boolean;
}

export type FormValues = Record<string, string | boolean | string[]>;

const pairs = (options: Option[] = []) =>
  options.map((o) =>
    typeof o === "string" ? ([o, o] as [string, string]) : o,
  );

function schemaFor(field: FieldSpec): z.ZodType {
  if (field.type === "switch") return z.boolean();
  if (field.type === "chips") {
    const list = z.array(z.string());
    return field.optional
      ? list
      : list.min(1, `Choose at least one: ${field.label.toLowerCase()}`);
  }
  return z.string().superRefine((value, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    const v = value.trim();
    if (!v) {
      if (!field.optional) fail(`${field.label} is required`);
      return;
    }
    if (field.type === "email" && !z.email().safeParse(v).success)
      fail("Enter a valid email address");
    if (field.type === "url" && !/^https?:\/\/\S+\.\S+/.test(v))
      fail("Enter a full address starting with http:// or https://");
    if (field.type === "tel" && !/^\+?[0-9X\s-]{7,20}$/i.test(v))
      fail("Include the country code, for example +880 1X00-000000");
    if (field.type === "number" && !(Number(v) >= 0))
      fail("Enter a number of 0 or more");
    if (field.type === "password" && !field.existing && v.length < 8)
      fail("Use at least 8 characters");
  });
}

function defaultsFor(fields: FieldSpec[], initial: FormValues): FormValues {
  return Object.fromEntries(
    fields.map((f) => [
      f.name,
      initial[f.name] ??
        (f.type === "switch" ? false : f.type === "chips" ? [] : ""),
    ]),
  );
}

interface FormProps {
  fields: FieldSpec[];
  initial?: FormValues;
  submitLabel: string;
  onSubmit: (values: FormValues) => unknown;
  onCancel?: () => void;
  validate?: (values: FormValues) => Record<string, string>;
  aside?: (values: FormValues) => ReactNode;
  onDirty?: (dirty: boolean) => void;
}

export function Form({
  fields,
  initial = {},
  submitLabel,
  onSubmit,
  onCancel,
  validate,
  aside,
  onDirty,
}: FormProps) {
  const id = useId();
  const schema = z
    .object(Object.fromEntries(fields.map((f) => [f.name, schemaFor(f)])))
    .superRefine((values, ctx) => {
      for (const [path, message] of Object.entries(
        validate?.(values as FormValues) ?? {},
      ))
        ctx.addIssue({ code: "custom", path: [path], message });
    });
  const resolver = zodResolver(
    schema as never,
  ) as unknown as Resolver<FormValues>;
  const form = useForm<FormValues>({
    resolver,
    defaultValues: defaultsFor(fields, initial),
  });
  const { errors, isSubmitting, isDirty } = form.formState;
  const values = useWatch({ control: form.control }) as FormValues;

  useEffect(() => {
    onDirty?.(isDirty);
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty, onDirty]);

  const errorList = fields.filter((f) => errors[f.name]);

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(async (v) => {
        try {
          await onSubmit(v);
          form.reset(v);
        } catch {
          // The caller shows the failure; keep what the user typed.
        }
      })}
    >
      {errorList.length > 1 ? (
        <div
          role="alert"
          className="mb-4 rounded-card bg-danger-bg p-3 text-xs text-danger"
        >
          <p className="font-bold">Please fix {errorList.length} fields:</p>
          <ul className="list-inside list-disc">
            {errorList.map((f) => (
              <li key={f.name}>
                <a href={`#${id}-${f.name}`} className="underline">
                  {f.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {fields.map((f) => {
          const inputId = `${id}-${f.name}`;
          const error = errors[f.name]?.message as string | undefined;
          const describe =
            error || f.helper || f.type === "datetime" ? `${inputId}-help` : undefined;
          const common = {
            id: inputId,
            "aria-invalid": !!error,
            "aria-describedby": describe,
            className: "control",
            ...form.register(f.name),
          };
          const group = f.type === "radio" || f.type === "chips";
          const wide =
            f.full || f.type === "textarea" || group || f.type === "file";
          const Label = group ? "p" : "label";
          const helper =
            f.type === "datetime"
              ? ["Time zone: Asia/Dhaka.", f.helper].filter(Boolean).join(" ")
              : f.helper;
          return (
            <div
              key={f.name}
              className={cn("min-w-0", wide && "md:col-span-2")}
            >
              <Label
                {...(group ? { id: `${inputId}-label` } : { htmlFor: inputId })}
                className={
                  f.type === "switch"
                    ? "flex min-h-11 cursor-pointer items-center gap-3 rounded-control border border-line-2 px-3.5 py-2 text-xs font-semibold"
                    : "mb-1 block text-xs font-semibold"
                }
              >
                {f.label}
                {f.optional ? (
                  <span className="font-normal text-ink-2"> (Optional)</span>
                ) : null}
                {f.type === "switch" ? (
                  <>
                    <span aria-hidden className="ml-auto text-ink-2">
                      {values[f.name] ? "Yes" : "No"}
                    </span>
                    <input
                      type="checkbox"
                      // biome-ignore lint/a11y/useAriaPropsForRole: a native checkbox supplies the checked state
                      role="switch"
                      {...common}
                      className=""
                    />
                  </>
                ) : null}
              </Label>
              {f.type === "textarea" ? (
                <textarea rows={3} {...common} />
              ) : f.type === "select" ? (
                <select {...common}>
                  <option value="">Select…</option>
                  {pairs(f.options).map(([v, text]) => (
                    <option key={v} value={v}>
                      {text}
                    </option>
                  ))}
                </select>
              ) : group ? (
                <fieldset
                  id={inputId}
                  aria-labelledby={`${inputId}-label`}
                  className="flex flex-wrap gap-2"
                >
                  {pairs(f.options).map(([v, text]) => (
                    <label
                      key={v}
                      className="flex min-h-10 cursor-pointer items-center gap-2 rounded-control border border-line-2 px-3 text-xs has-checked:border-brand has-checked:bg-brand has-checked:font-bold has-checked:text-on-brand pointer-coarse:min-h-11"
                    >
                      <input
                        type={f.type === "radio" ? "radio" : "checkbox"}
                        value={v}
                        {...form.register(f.name)}
                      />
                      {text}
                    </label>
                  ))}
                </fieldset>
              ) : f.type === "switch" ? null : f.type === "file" ? (
                <div className="rounded-card border border-dashed border-line-3 p-4 text-center">
                  <Upload className="mx-auto size-6 text-navy" aria-hidden />
                  <input
                    id={inputId}
                    type="file"
                    className="mx-auto mt-2 block max-w-full text-xs"
                    onChange={(e) =>
                      form.setValue(f.name, e.target.files?.[0]?.name ?? "", {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  />
                  <p className="mt-1 text-xs text-ink-2">
                    {isLive
                      ? "Only the file name is recorded."
                      : "Mock only: the file name is used, nothing is uploaded."}
                  </p>
                </div>
              ) : f.type === "date" || f.type === "datetime" ? (
                <DateField
                  id={inputId}
                  value={String(values[f.name] ?? "")}
                  withTime={f.type === "datetime"}
                  clearable={f.optional}
                  invalid={!!error}
                  describedBy={describe}
                  onChange={(next) =>
                    form.setValue(f.name, next, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                />
              ) : (
                <>
                  <input
                    type={
                      f.type === "combobox" || f.type === "url" || !f.type
                        ? "text"
                        : f.type
                    }
                    list={f.type === "combobox" ? `${inputId}-list` : undefined}
                    autoComplete={f.type === "password" ? "off" : undefined}
                    {...common}
                  />
                  {f.type === "combobox" ? (
                    <datalist id={`${inputId}-list`}>
                      {pairs(f.options).map(([v]) => (
                        <option key={v} value={v} />
                      ))}
                    </datalist>
                  ) : null}
                </>
              )}
              {error ? (
                <p
                  id={describe}
                  className="mt-1 flex items-center gap-1 text-xs text-danger"
                >
                  <CircleAlert className="size-4 shrink-0" aria-hidden />
                  {error}
                </p>
              ) : helper ? (
                <p id={describe} className="mt-1 text-xs text-ink-2">
                  {helper}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
      {aside ? <div className="mt-4">{aside(values)}</div> : null}
      {/* Stays in view only in a pop-up; on a page it would cover the fields. */}
      <div className="mt-5 [.sheet_&]:sticky [.sheet_&]:-bottom-5 flex justify-end gap-2 border-t border-line bg-surface py-3">
        {onCancel ? <Button onClick={onCancel}>Cancel</Button> : null}
        <Button type="submit" variant="primary" loading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

/** A form in a dialog. Warns before discarding unsaved changes; closes after a successful save. */
export function FormDialog({
  open,
  onClose,
  title,
  description,
  ...form
}: Omit<FormProps, "onCancel" | "onDirty"> & {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
}) {
  const [dirty, setDirty] = useState(false);
  const close = () => {
    if (dirty && !window.confirm("Discard your unsaved changes?")) return;
    setDirty(false);
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title={title}
      description={description}
      wide
    >
      <Form
        {...form}
        onDirty={setDirty}
        onCancel={close}
        onSubmit={async (values) => {
          await form.onSubmit(values);
          setDirty(false);
          onClose();
        }}
      />
    </Dialog>
  );
}
