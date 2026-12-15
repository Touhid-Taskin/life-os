"use client";

import { useId } from "react";
import { motion } from "framer-motion";

interface LifeOSMarkProps {
  size?: "sm" | "md" | "lg";
  animated?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<LifeOSMarkProps["size"]>, string> = {
  sm: "h-9 w-9",
  md: "h-11 w-11",
  lg: "h-14 w-14",
};

const ORBIT_NODES = [
  { cx: 20, cy: 6.4, color: "#818CF8" },
  { cx: 31.78, cy: 13.2, color: "#38BDF8" },
  { cx: 31.78, cy: 26.8, color: "#34D399" },
  { cx: 20, cy: 33.6, color: "#FBBF24" },
  { cx: 8.22, cy: 26.8, color: "#A78BFA" },
  { cx: 8.22, cy: 13.2, color: "#F472B6" },
];

export function LifeOSMark({
  size = "md",
  animated = true,
  className = "",
}: LifeOSMarkProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `lifeos-bg-${uid}`;
  const ringId = `lifeos-ring-${uid}`;
  const orbitId = `lifeos-orbit-${uid}`;
  const starId = `lifeos-star-${uid}`;

  return (
    <motion.span
      whileHover={animated ? { scale: 1.06 } : undefined}
      transition={{ type: "spring", stiffness: 380, damping: 24 }}
      className={`inline-flex shrink-0 items-center justify-center rounded-[14px] shadow-[0_8px_24px_-6px_rgba(99,102,241,0.55)] ${SIZE_CLASSES[size]} ${className}`}
    >
      <svg
        viewBox="0 0 40 40"
        fill="none"
        className="h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgId} x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#111827" />
            <stop offset="52%" stopColor="#1E1B4B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>

          <linearGradient id={ringId} x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.5" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#34D399" stopOpacity="0.5" />
          </linearGradient>

          <linearGradient id={orbitId} x1="6" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6366F1" />
            <stop offset="50%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#34D399" />
          </linearGradient>

          <linearGradient id={starId} x1="10" y1="10" x2="30" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#E0F2FE" />
          </linearGradient>
        </defs>

        {/* Sculpted Squircle Backdrop */}
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="11"
          fill={`url(#${bgId})`}
          stroke={`url(#${ringId})`}
          strokeWidth="1.2"
        />

        {/* Orbital Track + Six Domain Nodes */}
        <motion.g
          style={{ transformOrigin: "20px 20px" }}
          animate={animated ? { rotate: 360 } : undefined}
          transition={
            animated
              ? { duration: 28, repeat: Infinity, ease: "linear" }
              : undefined
          }
        >
          <circle
            cx="20"
            cy="20"
            r="13.6"
            stroke={`url(#${orbitId})`}
            strokeWidth="1.5"
            strokeDasharray="10.2 3.8"
            strokeLinecap="round"
            opacity="0.92"
          />

          {ORBIT_NODES.map((node, idx) => (
            <circle
              key={idx}
              cx={node.cx}
              cy={node.cy}
              r="2.25"
              fill={node.color}
              stroke="#0F172A"
              strokeWidth="0.75"
            />
          ))}
        </motion.g>

        {/* Central Sculpted 4-Point AI Spark */}
        <path
          d="M20 9.6 C20.85 15.8 24.2 19.15 30.4 20 C24.2 20.85 20.85 24.2 20 30.4 C19.15 24.2 15.8 20.85 9.6 20 C15.8 19.15 19.15 15.8 20 9.6 Z"
          fill={`url(#${starId})`}
        />
        <path
          d="M20 15.8 L22.1 20 L20 24.2 L17.9 20 Z"
          fill="#6366F1"
          opacity="0.28"
        />
      </svg>
    </motion.span>
  );
}
