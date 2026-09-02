"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { navLinks } from "@/config/site";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { PricingModeSwitch } from "@/components/layout/PricingModeSwitch";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function MarketingHeader() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur-xl">
      <div className="container mx-auto flex min-h-16 items-center justify-between gap-4 px-4 py-2">
        <BrandLogo heightClass="h-10 sm:h-12" />

        <nav className="hidden items-center gap-6 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "text-sm text-muted-foreground transition-colors hover:text-foreground",
                pathname === link.href && "text-foreground font-medium"
              )}
            >
              {link.title}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <PricingModeSwitch />
          <ThemeToggle />
          {status !== "loading" && session?.user ? (
            <>
              {isAdmin && (
                <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
                  <Link href="/adminpage">Admin</Link>
                </Button>
              )}
              <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
                <Link href="/dashboard">Account</Link>
              </Button>
              <Button variant="ghost" size="sm" onClick={() => signOut({ callbackUrl: "/" })}>
                Sign out
              </Button>
            </>
          ) : (
            <Button variant="outline" size="sm" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
          )}
          <Button variant="solar" size="sm" asChild className="hidden sm:inline-flex">
            <Link href="/calculator">Start Calculator</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
