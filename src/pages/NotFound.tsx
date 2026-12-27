import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const NotFound = () => (
  <div className="min-h-screen grid place-items-center bg-muted p-6 text-center">
    <div>
      <p className="text-4xl font-bold">404</p>
      <p className="mt-2 mb-6 text-muted-foreground">Aradığınız sayfa bulunamadı.</p>
      <Button asChild><Link to="/">Ana sayfaya dön</Link></Button>
    </div>
  </div>
);

export default NotFound;
