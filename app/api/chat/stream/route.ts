import { GET as loadChat } from "../route";

// Short-lived SSE responses let EventSource reconnect to a fresh snapshot
// and re-check the session, without holding a serverless function open.
export async function GET(request:Request) {
  const response=await loadChat(request);
  if(!response.ok) return response;
  return new Response("retry: 6500\ndata: "+await response.text()+"\n\n", {
    headers:{"Content-Type":"text/event-stream","Cache-Control":"private, no-store"}
  });
}
