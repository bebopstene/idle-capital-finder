import { COVERAGE } from "@/lib/coverage"

export async function GET() {
  return Response.json(COVERAGE)
}
