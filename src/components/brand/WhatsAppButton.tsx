import { Button } from "@astryxdesign/core/Button";
import { whatsappLink } from "@/config/brand";

/** WhatsApp glyph (brand mark, simplified), sized by the Button. */
export function WhatsAppGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="1.15em" height="1.15em" aria-hidden="true" focusable="false" fill="currentColor">
      <path d="M12.04 2C6.55 2 2.1 6.45 2.1 11.94c0 1.75.46 3.46 1.33 4.97L2 22l5.22-1.37a9.9 9.9 0 0 0 4.82 1.23h.01c5.48 0 9.94-4.45 9.94-9.94A9.93 9.93 0 0 0 12.04 2Zm0 18.18h-.01a8.25 8.25 0 0 1-4.2-1.15l-.3-.18-3.1.81.83-3.02-.2-.31a8.23 8.23 0 0 1-1.26-4.39c0-4.56 3.71-8.27 8.28-8.27a8.27 8.27 0 0 1 8.26 8.28c0 4.56-3.71 8.23-8.3 8.23Zm4.53-6.19c-.25-.12-1.47-.72-1.7-.8-.23-.09-.39-.13-.56.12-.16.25-.64.8-.79.97-.14.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.12-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.43h-.48a.92.92 0 0 0-.66.31c-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.57.12.16 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.17-.48-.29Z" />
    </svg>
  );
}

export interface WhatsAppButtonProps {
  /** Prefilled message, e.g. `Hi LK Honey, I'd like to enquire about ${product}`. */
  message?: string;
  /** Visible label. Default "Chat on WhatsApp". */
  label?: string;
  /** Astryx Button variant. "primary" = ink, "honey" = honey gold. Default "primary". */
  variant?: "primary" | "secondary" | "ghost" | "honey";
  size?: "sm" | "md" | "lg";
  /** Icon-only round button (label becomes the aria-label). */
  isIconOnly?: boolean;
  /** Stretch to container width (mobile CTAs). */
  isFullWidth?: boolean;
  tooltip?: string;
  className?: string;
}

/**
 * Opens a WhatsApp chat with the store (number from src/config/brand.ts) in a new tab.
 * Use for enquiry-only products (e.g. Honey Mixed Nuts while its price is pending),
 * bulk/gift orders and support.
 *
 * @example <WhatsAppButton message="Hi, I'd like to order Honey Mixed Nuts" variant="honey" isFullWidth />
 */
export function WhatsAppButton({
  message,
  label = "Chat on WhatsApp",
  variant = "primary",
  size = "md",
  isIconOnly = false,
  isFullWidth = false,
  tooltip,
  className,
}: WhatsAppButtonProps) {
  return (
    <Button
      href={whatsappLink(message)}
      target="_blank"
      rel="noopener noreferrer"
      label={label}
      variant={variant}
      size={size}
      icon={<WhatsAppGlyph />}
      isIconOnly={isIconOnly}
      width={isFullWidth ? "100%" : undefined}
      tooltip={tooltip ?? (isIconOnly ? label : undefined)}
      className={className}
    />
  );
}
