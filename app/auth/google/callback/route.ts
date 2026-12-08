import { finishLogin } from "@/lib/google-login";

export const GET = (request: Request) => finishLogin(request);
