import { NextResponse } from "next/server";

/**
 * Health check endpoint — GET /api/health
 * Returns 200 with service status. Used by load balancers and uptime monitors.
 *
 * L5: Version info removed to prevent targeted attacks on known versions.
 */
export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      timestamp: new Date().toISOString(),
      service: "grablt-storefront",
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}
