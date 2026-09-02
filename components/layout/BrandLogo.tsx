import Link from "next/link";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  href?: string | null;
  className?: string;
  /** Tailwind height class — width follows the horizontal logo aspect. */
  heightClass?: string;
}

/** Horizontal NeoStellar mark (`logoH.png`) for headers, print, and in-app chrome. */
export function BrandLogo({
  href = "/",
  className,
  heightClass = "h-10",
}: BrandLogoProps) {
  const img = (
    // Native img so print/PDF-adjacent views capture the file without next/image srcset issues.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={siteConfig.logo}
      alt={siteConfig.name}
      className={cn("w-auto object-contain", heightClass)}
    />
  );

  if (!href) {
    return <span className={cn("inline-flex items-center", className)}>{img}</span>;
  }

  return (
    <Link href={href} className={cn("inline-flex items-center", className)} aria-label={siteConfig.name}>
      {img}
    </Link>
  );
}
