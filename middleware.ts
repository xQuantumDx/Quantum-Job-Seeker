import { NextRequest, NextResponse } from "next/server";
export function middleware(req: NextRequest) {
  const pass = process.env.DASHBOARD_PASSWORD;
  if (pass) {
    if (req.headers.get("authorization") !== `Basic ${btoa("owner:" + pass)}`)
      return new Response("Private dashboard", {
        status: 401,
        headers: { "WWW-Authenticate": 'Basic realm="Quantum"' },
      });
  } else if (
    process.env.NODE_ENV === "production" &&
    process.env.DEMO_MODE !== "true"
  )
    return new Response("Configure DASHBOARD_PASSWORD", { status: 503 });
  if (
    req.nextUrl.pathname.startsWith("/api/") &&
    req.method !== "GET" &&
    req.headers.get("x-quantum") !== "1"
  )
    return new Response(null, { status: 403 });
  return NextResponse.next();
}
export const config = { matcher: ["/", "/api/:path*"] };
