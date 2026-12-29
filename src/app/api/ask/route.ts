import { handleAskPost } from "@/lib/handlers/ask-handler";

export const maxDuration = 30;

export async function POST(request: Request): Promise<Response> {
  return handleAskPost(request);
}
