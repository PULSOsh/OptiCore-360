import type { SVGProps } from "react";
import type { OptiCoreIconName } from "./icon-names";

type Props = SVGProps<SVGSVGElement> & { name: OptiCoreIconName; size?: number };

export function OptiCoreIcon({ name, size = 24, ...props }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <use href={`/icons/opticore-icons.svg#icon-${name}`} />
    </svg>
  );
}
