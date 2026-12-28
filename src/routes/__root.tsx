import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { CartDrawer } from "@/components/cart-drawer";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Toaster } from "@/components/ui/sonner";
import { onAuthStateChanged } from "firebase/auth";
import { AuthProvider, type AuthState } from "@/hooks/use-auth";
import { CartProvider } from "@/hooks/use-cart";
import { recordSiteVisit } from "@/lib/analytics";
import { auth } from "@/lib/firebase";

const THEME_SCRIPT =
  "try{if(localStorage.getItem('zed-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Each content route, / included, sets its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Aestholic — Curated Fashion & Essentials" },
      {
        name: "description",
        content: "Curated fashion, accessories, and everyday essentials on Aestholic.",
      },
      { name: "author", content: "Aestholic" },
      { property: "og:site_name", content: "Aestholic" },
      { property: "og:title", content: "Aestholic — Curated Fashion & Essentials" },
      {
        property: "og:description",
        content: "Curated fashion, accessories, and everyday essentials on Aestholic.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "apple-touch-icon", href: "/favicon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=DM+Sans:opsz,wght@9..40,400..700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isNavigating = useRouterState({ select: (s) => s.isLoading });
  const [authState, setAuthState] = useState<AuthState>({ ready: false, user: null });
  const prevAuthKeyRef = useRef<string | null>(null);

  // The one auth listener of the app: it keeps the header in step with the session and
  // refreshes pages only when the signed-in person changes.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      const next = firebaseUser
        ? {
            id: firebaseUser.uid,
            email: firebaseUser.email ?? "",
            emailVerified: firebaseUser.emailVerified,
            displayName: firebaseUser.displayName,
            photoURL: firebaseUser.photoURL,
          }
        : null;
      const nextKey = next ? `${next.id}:${next.email}:${String(next.emailVerified)}` : "";
      const prevKey = prevAuthKeyRef.current;
      prevAuthKeyRef.current = nextKey;

      setAuthState((prev) => {
        if (
          prev.ready &&
          prev.user?.id === next?.id &&
          prev.user?.email === next?.email &&
          prev.user?.emailVerified === next?.emailVerified
        ) {
          return prev;
        }
        return { ready: true, user: next };
      });

      const identityChanged = prevKey === null ? next !== null : prevKey !== nextKey;
      if (identityChanged) {
        void router.invalidate();
        if (next) void queryClient.invalidateQueries();
      }
    });
    return () => unsubscribe();
  }, [router, queryClient]);

  useEffect(() => {
    const currentPath = window.location.pathname;
    if (currentPath.startsWith("/admin") || currentPath.startsWith("/auth")) return;
    void recordSiteVisit();
  }, []);

  // Recover once if a tab tries to load a stale module hash after a server restart or update.
  useEffect(() => {
    const RELOAD_KEY = "zed_chunk_reload_at";
    const onPreloadError = () => {
      try {
        const last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? "0");
        if (Number.isFinite(last) && Date.now() - last < 15_000) return;
        window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
      } catch {
        // Proceed with a reload if sessionStorage is unavailable.
      }
      window.location.reload();
    };
    window.addEventListener("vite:preloadError", onPreloadError);
    return () => window.removeEventListener("vite:preloadError", onPreloadError);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider value={authState}>
        <CartProvider>
          <div className="flex min-h-screen flex-col">
            {isNavigating ? (
              <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px] overflow-hidden bg-transparent"
              >
                <div className="animate-nav-progress h-full w-2/5 rounded-full bg-brand-ink/70" />
              </div>
            ) : null}
            <SiteHeader />
            <main className="flex-1">
              {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
              <div key={pathname} className="animate-page-in">
                <Outlet />
              </div>
            </main>
            <SiteFooter />
          </div>
          <CartDrawer />
          <Toaster position="top-center" richColors />
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
