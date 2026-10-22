import { forwardRef } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "inverse";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: false;
}

const variantClass: Record<ButtonVariant, string> = {
  primary:  "btn btn-primary",
  secondary: "btn btn-secondary",
  ghost:    "btn btn-ghost",
  inverse:  "btn btn-inverse",
};

const sizeClass: Record<ButtonSize, string> = {
  sm: "btn-sm",
  md: "",
  lg: "btn-lg",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "md", className = "", children, ...props }, ref) => {
    const classes = [variantClass[variant], sizeClass[size], className]
      .filter(Boolean)
      .join(" ");
    return (
      <button ref={ref} className={classes} {...props}>
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";

/* Polymorphic link-as-button — renders an <a> with button styling */
interface LinkButtonProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function LinkButton({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: LinkButtonProps) {
  const classes = [variantClass[variant], sizeClass[size], className]
    .filter(Boolean)
    .join(" ");
  return (
    <a className={classes} {...props}>
      {children}
    </a>
  );
}
