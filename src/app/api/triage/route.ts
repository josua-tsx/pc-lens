import { handleTriagePost } from "@/lib/handlers/triage-handler";

export const maxDuration = 30;

export async function POST(request: Request): Promise<Response> {
  return handleTriagePost(request);
}
