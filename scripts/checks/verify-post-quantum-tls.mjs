#!/usr/bin/env node
/**
 * Asks the live site for a post-quantum TLS handshake and reports what it
 * actually negotiated.
 *
 * What this can and cannot show:
 *
 *   - KEY AGREEMENT. Cloudflare's edge offers X25519MLKEM768, a hybrid of
 *     X25519 and ML-KEM-768 (FIPS 203). A session set up with it stays
 *     confidential against someone recording traffic today to decrypt on a
 *     future quantum computer. This script proves the edge selects it when a
 *     client offers it. Whether a given visitor gets it depends on their
 *     browser offering it; current Chrome, Firefox and Safari do.
 *   - AUTHENTICATION. The certificate is still signed with ECDSA. Cloudflare's
 *     documentation (read 2026-12-04) calls post-quantum authentication from
 *     visitor to edge "still under development", and browsers do not yet
 *     trust a post-quantum certificate for any site. That half is classical
 *     here and everywhere else; the script prints the signature type so the
 *     claim stays honest.
 *
 * Nothing in this repository turns the key agreement on or off: TLS ends at
 * Cloudflare. This is a check that the claim "the site uses post-quantum
 * encryption" is still true on the wire, run by hand with `pnpm run check:pq`.
 * It needs OpenSSL 3.5 or newer, the first release that knows the group.
 */
import { spawnSync } from 'node:child_process';

const HOST = process.argv[2] ?? 'cameronaaron.com';
export const POST_QUANTUM_GROUP = 'X25519MLKEM768';

/** Pull the negotiated protocol, group and signature out of `openssl s_client` output. */
export function parseHandshake(output) {
  const pick = (pattern) => pattern.exec(output)?.[1]?.trim();
  return {
    protocol: pick(/^Protocol\s*:\s*(\S+)/m) ?? pick(/New, (TLSv[\d.]+),/),
    group: pick(/Negotiated TLS1\.3 group:\s*(\S+)/) ?? pick(/Server Temp Key:\s*([^,\n]+)/),
    signature: pick(/Peer signature type:\s*(\S+)/),
    verified: /Verification: OK|Verify return code: 0 \(ok\)/.test(output),
  };
}

/** Why a handshake does not count as post-quantum; empty when it does. */
export function handshakeProblems(handshake) {
  const problems = [];
  if (handshake.protocol !== 'TLSv1.3') problems.push(`negotiated ${handshake.protocol ?? 'no protocol'}, not TLSv1.3`);
  if (handshake.group !== POST_QUANTUM_GROUP) {
    problems.push(`negotiated key agreement ${handshake.group ?? 'unknown'}, not ${POST_QUANTUM_GROUP}`);
  }
  if (!handshake.verified) problems.push('the certificate chain did not verify');
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = spawnSync(
    'openssl',
    ['s_client', '-connect', `${HOST}:443`, '-servername', HOST, '-groups', POST_QUANTUM_GROUP, '-tls1_3'],
    { input: '', encoding: 'utf8', timeout: 20_000 },
  );
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;

  if (result.error || /Call to SSL_CONF_cmd|Unknown (group|option)|invalid.*group/i.test(output)) {
    console.error(
      `✗ Could not offer ${POST_QUANTUM_GROUP}: this needs OpenSSL 3.5 or newer on PATH ` +
        `(${result.error?.message ?? 'the installed openssl does not know the group'}).`,
    );
    process.exit(2);
  }

  const handshake = parseHandshake(output);
  const problems = handshakeProblems(handshake);
  console.log(`${HOST}`);
  console.log(`  protocol        ${handshake.protocol}`);
  console.log(`  key agreement   ${handshake.group}  (post-quantum hybrid when ${POST_QUANTUM_GROUP})`);
  console.log(`  certificate     ${handshake.signature}  (classical: browsers trust no post-quantum certificate yet)`);

  if (problems.length > 0) {
    console.error(`✗ Not a post-quantum handshake: ${problems.join('; ')}.`);
    process.exit(1);
  }
  console.log('✓ Post-quantum key agreement negotiated.');
}
