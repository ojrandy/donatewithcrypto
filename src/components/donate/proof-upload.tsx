"use client";

// Donor screenshot upload (D-27). Used on the donate confirmation screen and on /track/, with each
// page's own class names passed in so it matches the page it sits on.
import { useRef, useState } from "react";
import { uploadDonationProof } from "@/app/actions";
import { MAX_PROOFS_PER_DONATION, MAX_PROOF_BYTES } from "@/lib/proofs";

type Props = {
  reference: string;
  initialCount?: number;
  boxClass: string;
  buttonClass: string;
  inputClass?: string;
  errorClass: string;
  errorShownClass?: string;
};

export function ProofUpload({ reference, initialCount = 0, boxClass, buttonClass, inputClass, errorClass, errorShownClass }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const full = count >= MAX_PROOFS_PER_DONATION;

  async function send() {
    const file = input.current?.files?.[0];
    if (!file) return setError("Choose a screenshot first.");
    if (file.size > MAX_PROOF_BYTES) return setError("That file is over 5 MB. Please send a smaller screenshot.");
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      fd.set("reference", reference);
      fd.set("proof", file);
      const res = await uploadDonationProof(fd);
      if (res.ok) {
        setCount(res.count);
        if (input.current) input.current.value = "";
      } else setError(res.error);
    } catch {
      setError("Couldn’t reach the server — please try again.");
    }
    setBusy(false);
  }

  return (
    <div className={boxClass} id="dcProofBox">
      <p>
        <strong>Send a screenshot of your transfer (optional).</strong> It helps our team match your donation faster. We still confirm
        every donation on the blockchain.
      </p>
      {count > 0 && (
        <p role="status">
          ✓ {count} screenshot{count > 1 ? "s" : ""} received. Thank you.
        </p>
      )}
      {!full && (
        <>
          <label htmlFor="dcProofFile" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
            Screenshot of your transfer
          </label>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <input
              ref={input}
              id="dcProofFile"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className={inputClass}
              style={{ flex: "1 1 220px", minWidth: 0 }}
              onChange={() => setError("")}
            />
            <button type="button" className={buttonClass} disabled={busy} onClick={send}>
              {busy ? "Uploading…" : count > 0 ? "Send another" : "Send screenshot"}
            </button>
          </div>
          <p style={{ fontSize: "0.85em", opacity: 0.8, margin: "6px 0 0" }}>JPEG, PNG or WebP, up to 5 MB. Please hide anything private, such as account balances.</p>
        </>
      )}
      {error && (
        <div className={`${errorClass} ${errorShownClass ?? ""}`} role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
