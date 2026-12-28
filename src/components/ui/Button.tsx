import type { HTMLMotionProps } from "motion/react";
import { motion } from "motion/react";
import { forwardRef } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "glass" | "danger" | "ghost";
type Size = "md" | "sm" | "icon";

type ButtonProps = HTMLMotionProps<"button"> & {
  variant?: Variant;
  size?: Size;
};

const variantClasses: Record<Variant, string> = {
  primary: "border border-transparent bg-gradient-to-r from-blue-700 to-violet-700 text-white hover:brightness-110",
  glass: "border border-[var(--field-border)] bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-2)]",
  danger: "border border-transparent bg-red-700 text-white hover:bg-red-800",
  ghost: "border border-transparent bg-transparent text-[var(--text)] hover:bg-white/10",
};

const sizeClasses: Record<Size, string> = {
  md: "h-10 px-4 rounded-lg text-[0.95rem]",
  sm: "h-8 px-2.5 rounded-lg text-[0.85rem]",
  icon: "h-10 w-10 rounded-lg grid place-items-center p-0",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "glass", size = "md", disabled, children, ...props }, ref) => {
    return (
      <motion.button
        ref={ref}
        type="button"
        disabled={disabled}
        whileHover={disabled ? undefined : { y: -1 }}
        whileTap={disabled ? undefined : { y: 0, scale: 0.98 }}
        transition={{ duration: 0.15 }}
        className={cn(
          "inline-flex items-center justify-center gap-2 font-semibold tracking-[-0.01em] cursor-pointer transition-shadow",
          "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none disabled:saturate-50",
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        {...props}
      >
        {children}
      </motion.button>
    );
  },
);
Button.displayName = "Button";
