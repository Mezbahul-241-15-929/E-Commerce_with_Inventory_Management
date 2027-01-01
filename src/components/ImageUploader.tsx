import React, { useRef, useState } from 'react';
import { Upload, X, Plus, Link as LinkIcon, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { uploadImageToImgBB } from '../lib/image-upload';

interface ImageUploaderProps {
  images: string[];
  onChange: (images: string[]) => void;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({ images, onChange }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [urlInput, setUrlInput] = useState('');

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of files) {
        if (file.size > 8 * 1024 * 1024) {
          toast.error(`${file.name} exceeds 8MB limit`);
          continue;
        }
        const url = await uploadImageToImgBB(file);
        uploaded.push(url);
      }
      if (uploaded.length > 0) {
        onChange([...images, ...uploaded]);
        toast.success(`Uploaded ${uploaded.length} image(s)`);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Image upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const addByUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://') && !trimmed.startsWith('/')) {
      toast.error('Please enter a valid image URL.');
      return;
    }
    onChange([...images, trimmed]);
    setUrlInput('');
  };

  const removeAt = (idx: number) => {
    onChange(images.filter((_, i) => i !== idx));
  };

  const makePrimary = (idx: number) => {
    if (idx === 0) return;
    const next = [...images];
    const [picked] = next.splice(idx, 1);
    next.unshift(picked);
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {images.map((url, idx) => (
          <div
            key={`${url}-${idx}`}
            className={`group relative h-20 w-20 rounded-lg border overflow-hidden bg-slate-100 ${
              idx === 0 ? 'border-blue-600 ring-2 ring-blue-600/20' : 'border-slate-200'
            }`}
          >
            <img src={url} alt={`Product ${idx + 1}`} className="h-full w-full object-cover" />
            {idx === 0 && (
              <span className="absolute bottom-0 inset-x-0 bg-slate-900/80 text-center text-[9px] font-semibold text-white py-0.5">
                Main
              </span>
            )}
            {idx !== 0 && (
              <button
                type="button"
                onClick={() => makePrimary(idx)}
                className="absolute bottom-0 inset-x-0 bg-slate-900/75 text-[9px] font-medium text-white py-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                Set main
              </button>
            )}
            <button
              type="button"
              onClick={() => removeAt(idx)}
              className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-slate-700 shadow hover:text-red-600"
              aria-label="Remove image"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}

        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-500 hover:border-slate-900 hover:text-slate-900 transition-colors disabled:opacity-50"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          <span className="text-[10px] font-medium">{uploading ? 'Uploading' : 'Upload'}</span>
        </button>
        <input ref={fileRef} type="file" accept="image/*" multiple onChange={handleFiles} className="hidden" />
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <LinkIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addByUrl();
              }
            }}
            placeholder="Or paste an image URL..."
            className="h-9 w-full rounded-lg border border-slate-200 pl-8 pr-3 text-xs focus:border-slate-900 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={addByUrl}
          className="flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>
    </div>
  );
};
