import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';

export type VerifyToken = (token: string) => Promise<JWTPayload & { sub: string }>;

export interface VerifierOptions {
  /** Expected `iss` claim. For Auth0 this is `https://<domain>/` (with the trailing slash). */
  issuer: string;
  audience: string;
  /** Key set used to check signatures. Production uses Auth0's JWKS; tests inject a local key set. */
  keys: JWTVerifyGetKey;
}

export function createVerifier({ issuer, audience, keys }: VerifierOptions): VerifyToken {
  return async (token) => {
    const { payload } = await jwtVerify(token, keys, { issuer, audience, algorithms: ['RS256'] });
    if (!payload.sub) throw new Error('token has no sub');
    return payload as JWTPayload & { sub: string };
  };
}

export function auth0Verifier(domain: string, audience: string): VerifyToken {
  return createVerifier({
    issuer: `https://${domain}/`,
    audience,
    // jose caches the key set and refetches it when it sees an unknown key id (Auth0 key rotation)
    keys: createRemoteJWKSet(new URL(`https://${domain}/.well-known/jwks.json`)),
  });
}
