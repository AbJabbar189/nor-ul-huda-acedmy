import React from "react";
import Link from "next/link";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "outline" | "whatsapp" | "ghost" | "pale";
  size?: "sm" | "md" | "lg";
  href?: string;
  external?: boolean;
  children: React.ReactNode;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = "primary",
  size = "md",
  href,
  external,
  children,
  icon,
  className = "",
  ...props
}) => {
  const baseStyles =
    "inline-flex items-center justify-center font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg";

  const sizeStyles = {
    sm: "px-3.5 py-1.5 text-sm gap-1.5",
    md: "px-5 py-2.5 text-base gap-2",
    lg: "px-7 py-3.5 text-lg gap-2.5",
  }[size];

  const variantStyles = {
    primary:
      "bg-[#0A5F42] text-white hover:bg-[#084c35] focus:ring-[#0A5F42] shadow-sm hover:shadow",
    outline:
      "border-2 border-[#0A5F42] text-[#0A5F42] hover:bg-[#EAF2E7] focus:ring-[#0A5F42]",
    whatsapp:
      "bg-[#008102] text-white hover:bg-[#006e02] focus:ring-[#008102] shadow-sm hover:shadow",
    ghost:
      "text-[#1C2921] hover:bg-[#EAF2E7] hover:text-[#0A5F42] focus:ring-[#0A5F42]",
    pale:
      "bg-[#EAF2E7] text-[#0A5F42] hover:bg-[#dce6d8] focus:ring-[#0A5F42]",
  }[variant];

  const combinedClasses = `${baseStyles} ${sizeStyles} ${variantStyles} ${className}`;

  if (href) {
    if (external) {
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={combinedClasses}
        >
          {icon && <span className="shrink-0">{icon}</span>}
          <span>{children}</span>
        </a>
      );
    }
    return (
      <Link href={href} className={combinedClasses}>
        {icon && <span className="shrink-0">{icon}</span>}
        <span>{children}</span>
      </Link>
    );
  }

  return (
    <button className={combinedClasses} {...props}>
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{children}</span>
    </button>
  );
};
