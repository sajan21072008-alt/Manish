import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, ShoppingBag } from "lucide-react";

import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { signOut } from "firebase/auth";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { auth, isBootstrappedAdminEmail } from "@/lib/firebase";

const navLink =
  "shrink-0 whitespace-nowrap rounded-full px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:bg-secondary data-[status=active]:text-foreground sm:px-3 sm:text-sm";

export function SiteHeader() {
  const { user } = useAuth();
  const { itemCount, openCart } = useCart();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const isAdmin = user ? isBootstrappedAdminEmail(user.email, user.emailVerified) : false;

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut(auth);
    void navigate({ to: "/", replace: true });
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-3 sm:px-6">
        <Link to="/" aria-label="Aestholic home" className="shrink-0">
          <Logo />
        </Link>
        <nav className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2" aria-label="Main">
          <Link to="/" className={`${navLink} hidden sm:inline-flex`} activeOptions={{ exact: true }}>
            Shop
          </Link>
          {isAdmin ? (
            <Link to="/admin" className={navLink}>
              Admin
            </Link>
          ) : null}
        </nav>
        <div className="flex shrink-0 items-center gap-2 pl-1 sm:gap-2.5 sm:pl-2">
          {!user ? (
            <Link
              to="/auth"
              className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-full border border-border bg-brand-gradient px-4 text-sm font-semibold text-on-brand transition duration-200 hover:brightness-[0.98] sm:px-5"
            >
              Login
            </Link>
          ) : null}
          <Button
            variant="ghost"
            size="icon"
            className="relative size-10 shrink-0 rounded-full border border-border/70 bg-card/85 text-foreground/80 shadow-xs transition-colors hover:border-ring/60 hover:bg-secondary hover:text-foreground"
            onClick={() => openCart("cart")}
            aria-label={`Open shopping bag (${itemCount} ${itemCount === 1 ? "item" : "items"})`}
          >
            <ShoppingBag className="size-[18px]" strokeWidth={1.75} />
            {itemCount > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[10px] font-bold leading-[18px] text-primary-foreground ring-2 ring-background tabular-nums">
                {itemCount > 99 ? "99+" : itemCount}
              </span>
            ) : null}
          </Button>
          <ThemeToggle />
          {user ? (
            <Button
              variant="ghost"
              size="icon"
              className="size-10 shrink-0 rounded-full border border-border/70 bg-card/85 text-foreground/80 shadow-xs transition-colors hover:border-ring/60 hover:bg-secondary hover:text-foreground"
              onClick={() => void handleSignOut()}
              aria-label="Sign out"
            >
              <LogOut className="size-[18px]" strokeWidth={1.75} />
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
