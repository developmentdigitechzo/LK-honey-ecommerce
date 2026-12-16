import type { ElementType, ReactNode } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { LkThemeProvider } from "@/theme/LkThemeProvider";

export type SectionTone = "cream" | "white" | "muted" | "ink" | "honey";

const TONE: Record<SectionTone, string> = {
  cream: "bg-cream text-ink",
  white: "bg-surface text-primary",
  muted: "bg-muted text-primary",
  ink: "bg-ink text-cream",
  honey: "bg-honey-tint text-ink",
};

const SPACE = {
  none: "",
  sm: "py-8 md:py-10",
  md: "py-12 md:py-16 xl:py-20",
  lg: "py-16 md:py-24 xl:py-28",
} as const;

const WIDTH = {
  narrow: "max-w-3xl",
  default: "max-w-7xl",
  wide: "max-w-screen-2xl",
  full: "max-w-none",
} as const;

export interface SectionProps {
  children: ReactNode;
  /** Background tone. "ink" also switches Astryx components inside to the theme's dark values. */
  tone?: SectionTone;
  /** Vertical rhythm (mobile → desktop). Default "md": 48 / 64 / 80px. */
  space?: keyof typeof SPACE;
  /** Content max width. Default 1280px container with 16/24/32px gutters. */
  width?: keyof typeof WIDTH;
  /** Anchor id (e.g. for in-page nav). */
  id?: string;
  /** Rendered element. Default "section". */
  as?: ElementType;
  /** Accessible name when there is no visible heading inside. */
  "aria-label"?: string;
  className?: string;
  /** Extra classes on the inner container. */
  containerClassName?: string;
}

/**
 * Page band with LK tone, vertical rhythm and the standard container/gutters.
 * Use one per homepage band; nest SectionHeading as its first child.
 *
 * @example <Section tone="cream" space="lg"><SectionHeading eyebrow="Our range" title="Pure honey" /></Section>
 */
export function Section({
  children,
  tone = "cream",
  space = "md",
  width = "default",
  id,
  as: Tag = "section",
  className = "",
  containerClassName = "",
  ...rest
}: SectionProps) {
  const inner = <div className={`mx-auto w-full px-4 sm:px-6 lg:px-8 ${WIDTH[width]} ${containerClassName}`}>{children}</div>;
  return (
    <Tag id={id} aria-label={rest["aria-label"]} className={`relative w-full ${TONE[tone]} ${SPACE[space]} ${className}`}>
      {tone === "ink" ? <LkThemeProvider mode="dark">{inner}</LkThemeProvider> : inner}
    </Tag>
  );
}

export interface SectionHeadingProps {
  /** Short uppercase kicker above the title (1–3 words). */
  eyebrow?: string;
  /** Serif title. Keep it short (≤ 6 words). */
  title: ReactNode;
  /** One optional supporting line. No paragraphs. */
  subtitle?: ReactNode;
  /** Optional trailing action, e.g. a "View all" Button/Link. Sits right on ≥ md, below on mobile. */
  action?: ReactNode;
  align?: "start" | "center";
  /** Heading level for document outline. Default 2. */
  level?: 1 | 2 | 3;
  /** Use on ink sections. */
  tone?: "ink" | "cream";
  className?: string;
}

/**
 * Eyebrow + serif title + optional subtitle/action, built on Astryx Heading/Text.
 *
 * @example <SectionHeading eyebrow="Bestsellers" title="Loved by families" action={<Button href="/shop" label="Shop all" />} />
 */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  action,
  align = "start",
  level = 2,
  tone = "ink",
  className = "",
}: SectionHeadingProps) {
  const centered = align === "center";
  return (
    <div
      className={`mb-8 flex flex-col gap-4 md:mb-10 ${
        centered ? "items-center text-center" : "md:flex-row md:items-end md:justify-between"
      } ${className}`}
    >
      <div className={`flex max-w-2xl flex-col gap-2 ${centered ? "items-center" : ""}`}>
        {eyebrow && (
          <span
            className={`text-xs font-semibold uppercase tracking-widest ${tone === "cream" ? "text-champagne" : "text-honey-deep"}`}
          >
            {eyebrow}
          </span>
        )}
        <Heading
          level={level}
          textWrap="balance"
          justify={centered ? "center" : "start"}
          color={tone === "cream" ? "inherit" : "primary"}
          className={level === 1 ? "text-4xl leading-tight md:text-5xl" : "text-3xl leading-tight md:text-4xl"}
        >
          {title}
        </Heading>
        {subtitle && (
          <Text type="large" color={tone === "cream" ? "inherit" : "secondary"} display="block" textWrap="pretty" justify={centered ? "center" : "start"}>
            {subtitle}
          </Text>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
