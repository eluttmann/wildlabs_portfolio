import type { HTMLAttributes } from "react";
import { HEADLINE_LINES } from "@/content/site";

/**
 * The site's thesis, set the same wherever it appears: the 2D hero, the 3D home's white opening and over the world
 * (Eric, Dec 16). Centred capitals, 28px in a 344px measure on phones (four lines: ENABLE ACCESS TO / UNDERSTANDING &
 * / ACTION THROUGH / SPATIAL AI), 40px on three lines from tablet up. Colour, shadow and position come from the caller.
 */
export function Headline({
  as: Tag = "p",
  className = "",
  ...rest
}: { as?: "h1" | "p" } & HTMLAttributes<HTMLHeadingElement | HTMLParagraphElement>) {
  return (
    <Tag
      className={`w-[344px] max-w-full text-center text-[28px] leading-[1.2] font-bold tracking-[0.02em] uppercase tablet:w-[640px] tablet:text-[40px] ${className}`}
      {...rest}
    >
      {HEADLINE_LINES.map((line) => (
        <span key={line} className="tablet:block">
          {line}{" "}
        </span>
      ))}
    </Tag>
  );
}
