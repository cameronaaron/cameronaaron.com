// @vitest-environment node
/**
 * Post-quantum TLS check — the offline half.
 *
 * `pnpm run check:pq` (scripts/checks/verify-post-quantum-tls.mjs) offers the
 * live site a hybrid post-quantum key agreement and reports what came back.
 * It needs the network and OpenSSL 3.5, so it is run by hand. What can be
 * pinned here is that the script tells the two outcomes apart: a check that
 * printed a tick for a classical handshake would be worse than no check.
 *
 * Both transcripts below are real `openssl s_client` output against
 * cameronaaron.com (2026-12-04), one offering X25519MLKEM768 and one offering
 * only X25519.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  POST_QUANTUM_GROUP,
  handshakeProblems,
  parseHandshake,
} from '../scripts/checks/verify-post-quantum-tls.mjs';

const HYBRID_TRANSCRIPT = `Peer signature type: ecdsa_secp256r1_sha256
Negotiated TLS1.3 group: X25519MLKEM768
Verification: OK
New, TLSv1.3, Cipher is TLS_AES_256_GCM_SHA384
Protocol: TLSv1.3`;

// OpenSSL 4.1 prints no "Negotiated TLS1.3 group" line for a classical group,
// so the absence of the line is what a classical handshake looks like.
const CLASSICAL_TRANSCRIPT = `Peer signature type: ecdsa_secp256r1_sha256
Verification: OK
New, TLSv1.3, Cipher is TLS_AES_256_GCM_SHA384
Protocol: TLSv1.3
Verify return code: 0 (ok)`;

describe('post-quantum-tls-contract', () => {
  it('reads the protocol, key agreement and certificate signature out of a handshake', () => {
    expect(parseHandshake(HYBRID_TRANSCRIPT)).toEqual({
      protocol: 'TLSv1.3',
      group: 'X25519MLKEM768',
      signature: 'ecdsa_secp256r1_sha256',
      verified: true,
    });
  });

  it('accepts the hybrid ML-KEM handshake', () => {
    expect(POST_QUANTUM_GROUP).toBe('X25519MLKEM768');
    expect(handshakeProblems(parseHandshake(HYBRID_TRANSCRIPT))).toEqual([]);
  });

  it('rejects a classical X25519 handshake even though it is TLS 1.3 and verifies', () => {
    expect(handshakeProblems(parseHandshake(CLASSICAL_TRANSCRIPT))).toEqual([
      'negotiated key agreement unknown, not X25519MLKEM768',
    ]);
  });

  it('rejects an older protocol, an unverified chain and output it cannot read', () => {
    const tls12 = parseHandshake('New, TLSv1.2, Cipher is ECDHE-ECDSA-AES128-GCM-SHA256\nServer Temp Key: X25519, 253 bits\nVerify return code: 0 (ok)');
    expect(tls12).toMatchObject({ protocol: 'TLSv1.2', group: 'X25519', verified: true });
    expect(handshakeProblems(tls12)).toContain('negotiated TLSv1.2, not TLSv1.3');

    const unverified = parseHandshake(HYBRID_TRANSCRIPT.replace('Verification: OK', 'Verification error: self-signed certificate'));
    expect(handshakeProblems(unverified)).toEqual(['the certificate chain did not verify']);

    expect(handshakeProblems(parseHandshake('connect: Connection refused'))).toEqual([
      'negotiated no protocol, not TLSv1.3',
      'negotiated key agreement unknown, not X25519MLKEM768',
      'the certificate chain did not verify',
    ]);
  });

  it('is wired as pnpm run check:pq', () => {
    const packageJson = JSON.parse(readFileSync(join(resolve(process.cwd()), 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(packageJson.scripts['check:pq']).toBe('node scripts/checks/verify-post-quantum-tls.mjs');
  });
});
