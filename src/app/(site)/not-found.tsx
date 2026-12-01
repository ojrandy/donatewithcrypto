// notFound() inside a public route: live's 404 body inside the (site) layout (D-20).
import { NotFound404 } from "@/components/not-found-404";

export default function NotFound() {
  return <NotFound404 />;
}
