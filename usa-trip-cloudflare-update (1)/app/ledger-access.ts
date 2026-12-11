import { env } from "cloudflare:workers";
import { headers } from "next/headers";
import { createRemoteJWKSet, jwtVerify } from "jose";

let signingKeys: { issuer: string; jwks: ReturnType<typeof createRemoteJWKSet> } | undefined;

export async function isLedgerMember() {
  const team = env.ACCESS_TEAM_NAME?.trim().toLowerCase();
  const audience = env.ACCESS_AUD?.trim();
  if (!team || !/^[a-z0-9][a-z0-9-]*$/.test(team) || !audience) return false;

  const token = (await headers()).get("Cf-Access-Jwt-Assertion");
  if (!token) return false;

  const issuer = `https://${team}.cloudflareaccess.com`;
  if (signingKeys?.issuer !== issuer) {
    signingKeys = {
      issuer,
      jwks: createRemoteJWKSet(new URL("/cdn-cgi/access/certs", issuer)),
    };
  }

  try {
    const { payload } = await jwtVerify(token, signingKeys.jwks, {
      issuer,
      audience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "email"],
    });
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    if (!email) return false;
    return (env.LEDGER_MEMBER_EMAILS ?? "").split(",")
      .some(memberEmail => memberEmail.trim().toLowerCase() === email);
  } catch {
    return false;
  }
}
