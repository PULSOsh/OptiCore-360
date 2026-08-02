type Props = { variant?: "horizontal" | "mark" | "negative"; className?: string };

const SRC: Record<NonNullable<Props["variant"]>, string> = {
  horizontal: "/logo.svg",
  mark: "/logo-mark.svg",
  negative: "/logo-negative.svg",
};

export function BrandLogo({ variant = "horizontal", className }: Props) {
  return <img className={className} src={SRC[variant]} alt="OptiCore 360" />;
}
