'use client';

import { useId, useRef, useState } from 'react';
import { CloudArrowUpIcon } from '@heroicons/react/24/outline';

/**
 * File upload per spec: white box with a neutral-200 border and 8px radius,
 * 16/24 padding; a 40px featured icon (neutral-100 with a 6px neutral-50
 * ring, 20px upload-cloud in neutral-600); "Click to upload" in brand-700
 * semibold followed by "or drag and drop"; text xs supporting line. Accepts a
 * click or a drop and hands the file to `onFile`.
 */
export function FileDropzone({
  name,
  accept,
  hint,
  onFile,
  disabled,
}: {
  name: string;
  accept?: string;
  hint: string;
  onFile?: (file: File | null) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const id = useId();

  const take = (file: File | null) => {
    setFileName(file?.name ?? null);
    onFile?.(file);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (disabled) return;
        const file = e.dataTransfer.files?.[0] ?? null;
        if (file && inputRef.current) {
          const dt = new DataTransfer();
          dt.items.add(file);
          inputRef.current.files = dt.files;
        }
        take(file);
      }}
      className={`flex flex-col items-center gap-1 rounded-lg border bg-white px-6 py-4 transition-colors ${dragging ? 'border-brand-300 bg-brand-50' : 'border-neutral-200'}`}
    >
      <div className="flex flex-col items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-full border-[6px] border-neutral-50 bg-neutral-100 text-neutral-600" aria-hidden>
          <CloudArrowUpIcon className="h-5 w-5" />
        </span>
        <div className="flex flex-col items-center gap-1 text-center">
          <p className="text-sm text-neutral-600">
            <label htmlFor={id} className={`cursor-pointer font-semibold text-brand-700 hover:text-brand-800 ${disabled ? 'pointer-events-none opacity-60' : ''}`}>
              Click to upload
            </label>{' '}
            or drag and drop
          </p>
          <p className="text-xs text-neutral-600">{fileName ? `Selected: ${fileName}` : hint}</p>
        </div>
      </div>
      <input ref={inputRef} id={id} name={name} type="file" accept={accept} disabled={disabled} className="sr-only" onChange={(e) => take(e.target.files?.[0] ?? null)} />
    </div>
  );
}
