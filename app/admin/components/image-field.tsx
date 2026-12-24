"use client";

import { useRef, useState } from "react";
import { Button, Input } from "@heroui/react";
import { uploadPresigned } from "@vercel/blob/client";

/** URL input with an upload button (Vercel Blob) and a small preview. */
export function ImageField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onFile = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const info = await fetch("/api/upload").then((r) => r.json());
      if (!info.configured) throw new Error("Bild-Upload ist nicht eingerichtet.");
      const ext = (file.name.match(/\.[a-zA-Z0-9]{1,5}$/)?.[0] ?? "").toLowerCase();
      const base = file.name
        .replace(/\.[^.]*$/, "")
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 40);
      const pathname = `wheel/${crypto.randomUUID()}-${base}${ext}`;
      const blob = await uploadPresigned(pathname, file, {
        access: info.access,
        handleUploadUrl: "/api/upload",
      });
      onChange(info.access === "public" ? blob.url : `/api/blob/${blob.pathname}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload fehlgeschlagen");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="flex gap-3 items-start">
      <div className="w-16 h-16 shrink-0 rounded-md bg-default-100 overflow-hidden flex items-center justify-center">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="max-w-full max-h-full object-contain" />
        ) : (
          <span className="text-xs text-default-400">kein Bild</span>
        )}
      </div>
      <div className="flex-1 flex flex-col gap-1">
        <div className="flex gap-2 items-center">
          <Input
            size="sm"
            label={label}
            value={value}
            onValueChange={onChange}
            placeholder="https://… oder /img/…"
          />
          <Button size="sm" variant="flat" isLoading={busy} onPress={() => fileRef.current?.click()}>
            Hochladen
          </Button>
        </div>
        {error && <p className="text-danger text-xs">{error}</p>}
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFile(file);
          }}
        />
      </div>
    </div>
  );
}
