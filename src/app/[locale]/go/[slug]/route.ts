import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

/**
 * GET /[locale]/go/[slug] — Route Handler (recette B AFFILIES-APPS).
 * Doit être un Route Handler, pas un Server Component page.tsx : `cookies().set()`
 * dans le rendu d'une page provoque un 500 déterministe (F1 CRITIQUE transverse,
 * LOCKS.md TRANSVERSAL:F1-go-page-to-route). Logique strictement inchangée :
 * 1) code de parrainage utilisateur, 2) code influenceur (promo -50% si encore
 * valide), 3) fallback accueil.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { db: { schema: "vida_langue" } }
  );

  // 1. Code de parrainage utilisateur
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, referral_code")
    .eq("referral_code", slug)
    .maybeSingle();

  if (profile) {
    const response = NextResponse.redirect(
      new URL(`/signup?ref=${slug}`, request.url)
    );
    response.cookies.set("vida_ref", slug, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });
    return response;
  }

  // 2. Code influenceur (promo -50% si encore valide)
  const { data: influencer } = await supabase
    .from("influencers")
    .select("id, user_id, promo_code, promo_expires_at")
    .eq("promo_code", slug)
    .maybeSingle();

  if (influencer) {
    const stillValid = influencer.promo_expires_at
      ? new Date(influencer.promo_expires_at).getTime() > Date.now()
      : false;
    const response = NextResponse.redirect(
      new URL(`/signup?ref=${slug}${stillValid ? "&promo=1" : ""}`, request.url)
    );
    response.cookies.set("vida_ref", slug, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });
    response.cookies.set("vida_inf", String(influencer.id), {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });
    return response;
  }

  return NextResponse.redirect(new URL("/", request.url));
}
