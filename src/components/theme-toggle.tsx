import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      window.localStorage.setItem("zed-theme", next ? "dark" : "light");
    } catch {
      // Storage can be unavailable; the choice then lasts for this visit only.
    }
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-10 shrink-0 rounded-full border border-border/70 bg-card/85 text-foreground/80 shadow-xs transition-colors hover:border-ring/60 hover:bg-secondary hover:text-foreground"
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {dark ? (
        <Sun className="size-[18px]" strokeWidth={1.75} />
      ) : (
        <Moon className="size-[18px]" strokeWidth={1.75} />
      )}
    </Button>
  );
}
