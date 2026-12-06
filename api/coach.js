// Vercel Function: POST /api/coach
// Set GEMINI_API_KEY in the Vercel project's Environment Variables.
import { handleCoach } from "../lib/coach.js";

export async function POST(request) {
  return handleCoach(request, process.env);
}
