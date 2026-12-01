import { useState } from "react";
import { Check, Link2, MessageCircle } from "lucide-react";
import type { Language } from "../lib/types";
import type { WhatsAppSharePayload } from "../lib/whatsappShare";

interface WhatsAppShareBarProps {
  payload: WhatsAppSharePayload;
  lang: Language;
  compact?: boolean;
  labelEn?: string;
  labelMl?: string;
  className?: string;
}

/**
 * 1-tap WhatsApp viral share pill (`https://wa.me/?text=...`) paired with a compact Copy Link button.
 * Opens directly into WhatsApp's contact/group forwarder on Android, iOS, and Web without OS share-sheet friction.
 */
export function WhatsAppShareBar({
  payload,
  lang,
  compact = false,
  labelEn,
  labelMl,
  className = "",
}: WhatsAppShareBarProps) {
  const [copied, setCopied] = useState(false);
  const isMl = lang === "ml";
  const label = isMl ? (labelMl ?? "വാട്സ്ആപ്പിൽ പങ്കുവെക്കൂ") : (labelEn ?? "Share on WhatsApp");

  const handleCopyLink = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard
        .writeText(payload.url)
        .then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        })
        .catch(() => {});
    }
  };

  return (
    <div className={`flex min-w-0 items-center gap-1.5 ${className}`}>
      <a
        href={payload.waUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[7px] bg-[#128C7E] text-white no-underline font-semibold transition-colors hover:bg-[#075E54] active:scale-[0.98] ${
          compact ? "px-2.5 py-1.5 text-[11.5px]" : "px-3 py-2 text-[12px]"
        }`}
      >
        <MessageCircle className={compact ? "h-3.5 w-3.5 shrink-0" : "h-4 w-4 shrink-0"} />
        <span className="truncate">{label}</span>
      </a>
      <button
        type="button"
        onClick={handleCopyLink}
        title={isMl ? "ലിങ്ക് പകർത്തുക" : "Copy direct link"}
        aria-label={isMl ? "ലിങ്ക് പകർത്തുക" : "Copy direct link"}
        className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-hover)] cursor-pointer active:scale-[0.98] ${
          compact ? "px-2 py-1.5 text-[11px]" : "px-2.5 py-2 text-[11.5px]"
        }`}
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" />
        ) : (
          <Link2 className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
        )}
        {!compact && (
          <span className="font-medium">
            {copied ? (isMl ? "പകർത്തി" : "Copied") : isMl ? "ലിങ്ക്" : "Copy"}
          </span>
        )}
      </button>
    </div>
  );
}
