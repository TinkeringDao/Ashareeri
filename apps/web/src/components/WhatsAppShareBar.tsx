import { useState } from "react";
import { Check, Link2, MessageCircle } from "lucide-react";
import type { Language } from "../lib/types";
import { shareViaArattai, type WhatsAppSharePayload } from "../lib/whatsappShare";

interface WhatsAppShareBarProps {
  payload: WhatsAppSharePayload;
  lang: Language;
  compact?: boolean;
  labelEn?: string;
  labelMl?: string;
  className?: string;
}

/**
 * Inline SVG mark inspired by Zoho Arattai's official rounded yellow-and-black
 * geometric chat glyph (zero external image requests, strict CSP compliant).
 */
function ArattaiLogoIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="1.5" y="1.5" width="21" height="21" rx="5.5" fill="#000000" />
      <path
        d="M7.2 8.2h5.2c1.4 0 2.4 1 2.4 2.4v4.7c0 .6-.5 1.1-1.1 1.1H9.4l-2.1 1.5c-.4.3-.9 0-.9-.5v-1.2c-.8-.3-1.4-1.1-1.4-2.1v-1.3c0-1.2.9-2.1 2.1-2.1h4.1v-1.1H7.2V8.2Zm1.1 4.1c-.4 0-.7.3-.7.7v.6c0 .4.3.7.7.7h4.2v-2H8.3Z"
        fill="#FFD400"
      />
      <rect x="16.4" y="7.8" width="2.1" height="9.2" rx="1" fill="#FFD400" />
    </svg>
  );
}

/**
 * 1-tap WhatsApp (`https://wa.me/?text=...`) + Arattai (native OS share on mobile,
 * clipboard copy + `web.arattai.in` on desktop) + Copy Link bar.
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
  const [arattaiNotice, setArattaiNotice] = useState(false);
  const isMl = lang === "ml";
  const label = isMl ? (labelMl ?? "വാട്സ്ആപ്പിൽ പങ്കുവയ്ക്കൂ") : (labelEn ?? "Share on WhatsApp");
  const arattaiLabel = arattaiNotice
    ? isMl
      ? "പകർത്തി · വെബ്"
      : "Copied · Web"
    : isMl
      ? "അരട്ടൈ"
      : "Arattai";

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

  const handleShareArattai = () => {
    void shareViaArattai(payload).then((outcome) => {
      if (outcome === "copied-web") {
        setArattaiNotice(true);
        window.setTimeout(() => setArattaiNotice(false), 2600);
      }
    });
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
        onClick={handleShareArattai}
        title={isMl ? "അരട്ടൈ (Arattai) വഴി പങ്കുവയ്ക്കുക" : "Share via Arattai (Zoho)"}
        aria-label={isMl ? "അരട്ടൈ (Arattai) വഴി പങ്കുവയ്ക്കുക" : "Share via Arattai"}
        className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[7px] border border-black/15 bg-[#FFD400] text-black font-bold transition-colors hover:bg-[#F2C700] cursor-pointer active:scale-[0.98] ${
          compact ? "px-2.5 py-1.5 text-[11.5px]" : "px-3 py-2 text-[12px]"
        }`}
      >
        {arattaiNotice ? (
          <Check className="h-3.5 w-3.5 shrink-0 text-black" />
        ) : (
          <ArattaiLogoIcon className={compact ? "h-3.5 w-3.5 shrink-0" : "h-4 w-4 shrink-0"} />
        )}
        <span className="whitespace-nowrap">{arattaiLabel}</span>
      </button>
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
