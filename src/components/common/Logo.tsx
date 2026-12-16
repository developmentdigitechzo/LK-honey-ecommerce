"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Leaf } from "lucide-react";

interface LogoProps {
  variant?: "dark" | "light";
  className?: string;
  size?: "sm" | "md" | "lg";
}

export const Logo: React.FC<LogoProps> = ({ variant = "dark", className = "", size = "md" }) => {
  const isLight = variant === "light";
  const [imgError, setImgError] = useState(false);

  // Height sizing
  const heightClass = size === "sm" ? "h-9" : size === "lg" ? "h-14" : "h-12";

  return (
    <Link
      href="/"
      className={`inline-flex items-center group transition-transform duration-300 hover:scale-[1.03] ${className}`}
      aria-label="Zuhi Hijabs Home"
    >
      <div className={`relative ${heightClass} w-auto flex items-center`}>
        {!imgError ? (
          <img
            src={isLight ? "/images/logo-white.png" : "/images/logo.png"}
            alt="Zuhi Hijabs Logo"
            width={180}
            height={120}
            onError={() => setImgError(true)}
            className={`${heightClass} w-auto object-contain transition-opacity duration-300`}
            loading="eager"
          />
        ) : (
          <div className="flex items-center gap-1.5 select-none">
            <Leaf className={`w-5 h-5 sm:w-6 sm:h-6 ${isLight ? "text-[#f7b8d8]" : "text-[#7b2d8e]"}`} />
            <span
              className={`font-serif text-lg sm:text-2xl font-bold tracking-tight ${
                isLight ? "text-white" : "text-[#7b2d8e]"
              }`}
            >
              Zuhi Hijabs
            </span>
          </div>
        )}
      </div>
    </Link>
  );
};
