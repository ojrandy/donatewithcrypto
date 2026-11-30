"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";

export function ShareBox({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-8 rounded-2xl border border-line bg-white p-5">
      <label htmlFor="share-url" className="label flex items-center gap-2">
        <Share2 size={16} /> Share this cause
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input id="share-url" readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="field text-sm" />
        <button
          type="button"
          className="btn btn-dark"
          onClick={async () => {
            try {
              if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
                await navigator.share({ title, url });
                return;
              }
              await navigator.clipboard.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            } catch {
              /* user cancelled */
            }
          }}
        >
          {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </div>
  );
}
