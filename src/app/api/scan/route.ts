import { handleScanPost } from "@/lib/handlers/scan-handler";

export const maxDuration = 30;

export async function POST(request: Request): Promise<Response> {
  return handleScanPost(request);
}
