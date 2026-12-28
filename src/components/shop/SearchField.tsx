"use client";

import "./search-field.css";
import { useRef } from "react";
import { X } from "lucide-react";
import { CombSearchIcon } from "@/components/brand/icons";

/** Sent by the search panel when the shopper is already on the shop page. */
export const SHOP_SEARCH_EVENT = "lk-shop-search";

export type SearchState = "idle" | "loading" | "found" | "none" | "error";

export interface SearchFieldProps {
  value: string;
  onChange: (v: string) => void;
  onEnter?: () => void;
  /** Drives the comb icon, the line and the words, so the shopper always sees what search is doing. */
  state: SearchState;
  count?: number;
  autoFocus?: boolean;
  placeholder?: string;
}

/** The one search input of the shop: used by the search panel and the shop page. */
export function SearchField({ value, onChange, onEnter, state, count = 0, autoFocus, placeholder = "Search honey, nuts…" }: SearchFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  const words = { idle: "", loading: "Loading", found: `${count} found`, none: "0 found", error: "Not loaded" }[state];
  return (
    <label className="lk-sf" data-state={state}>
      <CombSearchIcon level={state === "found" ? 1 : state === "loading" ? 0.45 : 0} />
      <input
        ref={input}
        className="lk-sf-input"
        type="search"
        aria-label="Search products"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          // Without this the same key press also clicks the button that gets focus back when the panel closes.
          e.preventDefault();
          if (onEnter) onEnter();
          else e.currentTarget.blur(); // results are already on the page: just put the phone keyboard away
        }}
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        maxLength={80}
        // The panel is opened by a tap on Search: the next thing the shopper does is type.
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus={autoFocus}
        data-autofocus={autoFocus || undefined}
      />
      <span className="lk-sf-count" role="status">
        {words}
      </span>
      {value && (
        <button
          type="button"
          className="lk-sf-clear"
          aria-label="Clear search"
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
        >
          <X aria-hidden="true" />
        </button>
      )}
      <span className="lk-sf-line" aria-hidden="true" />
    </label>
  );
}
