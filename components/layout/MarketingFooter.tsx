import Link from "next/link";
import { Sun } from "lucide-react";
import { footerLinks, siteConfig } from "@/config/site";

export function MarketingFooter() {
  return (
    <footer className="border-t border-border/40 bg-muted/30">
      <div className="container mx-auto px-4 py-12">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 font-semibold">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-solar text-solar-foreground">
                <Sun className="h-4 w-4" />
              </div>
              {siteConfig.name}
            </div>
            <p className="text-sm text-muted-foreground">{siteConfig.tagline}</p>
          </div>

          <div>
            <h4 className="mb-3 text-sm font-semibold">Tools</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {footerLinks.product.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="hover:text-foreground transition-colors">
                    {link.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="mb-3 text-sm font-semibold">Company</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {footerLinks.company.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="hover:text-foreground transition-colors">
                    {link.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="mb-3 text-sm font-semibold">Disclaimer</h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Estimates are for planning purposes only. A licensed solar engineer must perform
              site inspection and code-compliant design before installation.
            </p>
          </div>
        </div>

        <div className="mt-8 border-t border-border/40 pt-8 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {siteConfig.name}. Built for Philippine homeowners.
        </div>
      </div>
    </footer>
  );
}
