import React from "react";

interface BotanicalBranchProps {
  className?: string;
}

export const BotanicalBranch: React.FC<BotanicalBranchProps> = ({ className = "w-72 h-48" }) => {
  return (
    <svg
      viewBox="0 0 360 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} filter drop-shadow-[0_10px_20px_rgba(138,58,158,0.12)]`}
      aria-hidden="true"
    >
      <defs>
        {/* Natural Lush Green Leaf Gradients */}
        <linearGradient id="leafGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#8b2da3" />
          <stop offset="60%" stopColor="#561865" />
          <stop offset="100%" stopColor="#340e3e" />
        </linearGradient>

        <linearGradient id="leafGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#a542be" />
          <stop offset="50%" stopColor="#6a1d7d" />
          <stop offset="100%" stopColor="#3e114a" />
        </linearGradient>

        <linearGradient id="leafGrad3" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#611b73" />
          <stop offset="100%" stopColor="#b94ed4" />
        </linearGradient>

        {/* Stem Gradient */}
        <linearGradient id="stemGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6d5838" />
          <stop offset="100%" stopColor="#52345a" />
        </linearGradient>
      </defs>

      {/* Main Curved Twig / Stem */}
      <path
        d="M350 15 Q260 40 180 85 T40 160"
        stroke="url(#stemGrad)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M260 40 Q240 10 200 5"
        stroke="url(#stemGrad)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M210 70 Q170 45 130 50"
        stroke="url(#stemGrad)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M140 105 Q100 115 65 140"
        stroke="url(#stemGrad)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M90 135 Q70 170 30 195"
        stroke="url(#stemGrad)"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Leaf 1 (Top Right Tip) */}
      <g transform="translate(195, 2) rotate(-15)">
        <path
          d="M0 0 C25 -20 55 -15 70 5 C55 25 25 20 0 0 Z"
          fill="url(#leafGrad2)"
        />
        <path d="M0 0 Q35 0 65 5" stroke="#c87ddb" strokeWidth="1" opacity="0.6" />
      </g>

      {/* Leaf 2 (Main Cluster Center-Right) */}
      <g transform="translate(240, 35) rotate(-35)">
        <path
          d="M0 0 C30 -25 70 -20 85 8 C65 30 30 25 0 0 Z"
          fill="url(#leafGrad1)"
        />
        <path d="M0 0 Q45 2 80 8" stroke="#f3b3d6" strokeWidth="1.2" opacity="0.6" />
      </g>

      {/* Leaf 3 (Top Middle Leaf) */}
      <g transform="translate(125, 45) rotate(-20)">
        <path
          d="M0 0 C25 -22 65 -18 80 10 C60 28 25 22 0 0 Z"
          fill="url(#leafGrad2)"
        />
        <path d="M0 0 Q40 0 75 10" stroke="#f3b3d6" strokeWidth="1" opacity="0.6" />
      </g>

      {/* Leaf 4 (Upward Branch Leaf) */}
      <g transform="translate(160, 50) rotate(-60)">
        <path
          d="M0 0 C20 -20 50 -15 65 5 C50 20 20 18 0 0 Z"
          fill="url(#leafGrad3)"
        />
        <path d="M0 0 Q30 0 60 5" stroke="#db96ec" strokeWidth="1" opacity="0.5" />
      </g>

      {/* Leaf 5 (Center Body Leaf, Facing Down) */}
      <g transform="translate(170, 90) rotate(25)">
        <path
          d="M0 0 C30 -25 75 -15 90 12 C70 35 30 25 0 0 Z"
          fill="url(#leafGrad1)"
        />
        <path d="M0 0 Q45 3 85 12" stroke="#c571da" strokeWidth="1.2" opacity="0.6" />
      </g>

      {/* Leaf 6 (Lower Left Leaf) */}
      <g transform="translate(100, 120) rotate(10)">
        <path
          d="M0 0 C25 -20 60 -15 75 8 C55 25 25 20 0 0 Z"
          fill="url(#leafGrad2)"
        />
        <path d="M0 0 Q38 0 70 8" stroke="#f3b3d6" strokeWidth="1" opacity="0.6" />
      </g>

      {/* Leaf 7 (Bottom Branch Tip Leaf) */}
      <g transform="translate(30, 190) rotate(45)">
        <path
          d="M0 0 C22 -18 55 -12 65 6 C48 20 20 18 0 0 Z"
          fill="url(#leafGrad3)"
        />
        <path d="M0 0 Q32 0 60 6" stroke="#db96ec" strokeWidth="1" opacity="0.5" />
      </g>

      {/* Leaf 8 (Lower Side Leaf) */}
      <g transform="translate(65, 140) rotate(-25)">
        <path
          d="M0 0 C20 -15 48 -10 58 5 C42 16 18 14 0 0 Z"
          fill="url(#leafGrad1)"
        />
        <path d="M0 0 Q28 0 54 5" stroke="#f3b3d6" strokeWidth="0.8" opacity="0.6" />
      </g>

      {/* Leaf 9 (Young Light Leaf Tip) */}
      <g transform="translate(330, 15) rotate(10)">
        <path
          d="M0 0 C15 -10 35 -6 42 4 C30 12 12 10 0 0 Z"
          fill="url(#leafGrad3)"
        />
      </g>
    </svg>
  );
};
