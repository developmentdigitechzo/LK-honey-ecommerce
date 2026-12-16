import React from "react";

export const FloatingLeaves: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none z-0 opacity-40"
    >
      {/* Leaf 1 */}
      <svg
        className="absolute top-12 left-[8%] w-10 h-10 text-emerald-600/30 animate-float-slow"
        style={{ animationDelay: "0s" }}
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M17 8C8 10 5 19 5 19s8-1 12-7c1.7-2.6 1.3-4-0-4z" />
      </svg>

      {/* Leaf 2 */}
      <svg
        className="absolute top-36 right-[10%] w-12 h-12 text-forest-700/25 animate-float-slow"
        style={{ animationDelay: "2.5s", animationDuration: "7s" }}
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M12 2C6.5 2 2 6.5 2 12c0 4 2.5 7.5 6 9 0-3 1.5-6 4-7.5-1.5-1-2.5-2.8-2.5-4.8 0-3.3 2.7-6 6-6 1.8 0 3.3.8 4.4 2.1C18.6 3.2 15.5 2 12 2z" />
      </svg>

      {/* Leaf 3 */}
      <svg
        className="absolute bottom-16 left-[18%] w-8 h-8 text-emerald-700/20 animate-float-gentle"
        style={{ animationDelay: "1.2s" }}
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M17 8C8 10 5 19 5 19s8-1 12-7c1.7-2.6 1.3-4-0-4z" />
      </svg>

      {/* Leaf 4 */}
      <svg
        className="absolute bottom-24 right-[22%] w-9 h-9 text-forest-600/20 animate-float-slow"
        style={{ animationDelay: "3.5s", animationDuration: "8s" }}
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M20.2 7.8c-.8-2-2.5-3.5-4.6-4.1-2.2-.6-4.5.1-6.1 1.7L4 11l4.5 4.5 5.5-5.5c1-1 2.3-1.5 3.7-1.5 1.5 0 2.9.6 4 1.7.5-1 .6-1.7-1.5-2.4z" />
      </svg>
    </div>
  );
};
