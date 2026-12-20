import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import { Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MadeBy } from "@/components/MadeBy";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    document.title = "Page not found · Lunch Break Scheduler";
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-muted px-4">
      <div className="text-center max-w-sm">
        <img src="/betpawa-logo.svg" alt="betPawa" className="w-24 h-24 mx-auto mb-4" />
        <h1 className="mb-2 text-4xl font-bold">404</h1>
        <p className="mb-1 text-xl text-foreground">Page not found</p>
        <p className="mb-6 text-sm text-muted-foreground">
          The address <span className="font-mono">{location.pathname}</span> doesn’t exist. Check the link or go back to the booking page.
        </p>
        <Button asChild className="gap-2">
          <Link to="/">
            <Home className="w-4 h-4" />
            Go to the booking page
          </Link>
        </Button>
      </div>
      <MadeBy className="absolute bottom-4 left-4" />
    </div>
  );
};

export default NotFound;
