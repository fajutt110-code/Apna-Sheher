import { Download, Lock, X } from 'lucide-react';
import React, { useState } from 'react';

interface DownloadZipModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export function DownloadZipModal({ onClose, onSuccess }: DownloadZipModalProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError('Pehle download code enter karo.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/download-zip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: trimmed }),
      });

      if (!res.ok) {
        let msg = 'Download failed.';
        if (res.status === 401) msg = 'Galat code! Download block hai.';
        else if (res.status === 429) msg = 'Bohot zyada galat koshish! 15 min baad try karo.';
        else if (res.status === 404) msg = 'Protected ZIP sirf main server par available hai.';
        else {
          try {
            const data = (await res.json()) as { error?: string };
            if (data?.error) msg = data.error;
          } catch {
            // keep default msg
          }
        }
        setError(msg);
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Apna-Sheher-APK-Files.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      onSuccess();
      onClose();
    } catch {
      setError('Server connection error. Dobara koshish karo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 pointer-events-auto">
      <div className="hud-panel w-full max-w-xs rounded-2xl p-5 space-y-3 border border-amber-400/40">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
            <Lock className="w-4 h-4" />
            Protected ZIP Download
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[11px] text-zinc-300 leading-relaxed">
          ZIP file download karne ke liye apna secret code darj karein.
        </p>

        <form onSubmit={handleSubmit} className="space-y-2.5">
          <input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError(null);
            }}
            placeholder="Enter Code"
            className="w-full rounded-xl bg-zinc-950 border border-white/20 px-3.5 py-2.5 text-center text-base tracking-[0.25em] text-white placeholder:tracking-normal placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
          />

          {error && (
            <div className="text-[11px] font-semibold text-red-400 text-center">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-zinc-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {loading ? 'Checking...' : 'Verify & Download ZIP'}
          </button>
        </form>
      </div>
    </div>
  );
}
