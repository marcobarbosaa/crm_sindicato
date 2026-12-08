import { logout } from "@/lib/google-login";

export const POST = (request: Request) => logout(request);
