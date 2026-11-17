import React from "react";

export interface BadgeProps {
  children: React.ReactNode;
  variant?: "brand" | "leaf" | "olive" | "draft" | "outline";
  size?: "sm" | "md";
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = "brand",
  size = "md",
  className = "",
}) => {
  const baseStyles = "inline-flex items-center font-medium rounded-full";

  const sizeStyles = {
    sm: "px-2.5 py-0.5 text-xs",
    md: "px-3.5 py-1 text-sm",
  }[size];

  const variantStyles = {
    brand: "bg-[#EAF2E7] text-[#0A5F42] border border-[#DCE6D8]",
    leaf: "bg-[#008102]/10 text-[#008102] border border-[#008102]/20",
    olive: "bg-[#68912B]/10 text-[#68912B] border border-[#68912B]/20",
    draft: "bg-amber-50 text-amber-800 border border-amber-200",
    outline: "border border-[#DCE6D8] text-[#4A5E52] bg-white",
  }[variant];

  return (
    <span className={`${baseStyles} ${sizeStyles} ${variantStyles} ${className}`}>
      {children}
    </span>
  );
};
