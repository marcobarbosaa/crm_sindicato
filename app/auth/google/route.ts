import { startLogin } from "@/lib/google-login";

export const dynamic = "force-dynamic";
export const GET = (request: Request) => startLogin(request);
