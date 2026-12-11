/**
 * Fetching from official sites whose HTTPS servers send an incomplete certificate chain.
 *
 * Several Pakistani government sites (njp.gov.pk, digiskills.pk, peef.org.pk) send only their own
 * certificate, without the intermediate CA. Browsers fill the gap automatically ("AIA chasing") and so
 * does Windows, but Node on Linux servers rejects the connection with UNABLE_TO_VERIFY_LEAF_SIGNATURE.
 *
 * This does what browsers do, without weakening verification:
 *   1. read the server's certificate and its "CA Issuers" link (Authority Information Access);
 *   2. download that intermediate (public CA repositories, plain http by design; public IPs only, 64 KB cap);
 *   3. accept it only if it really signed the certificate below it, and repeat (max 3 levels) until a
 *      certificate is signed by a root Node already trusts;
 *   4. connect again with Node's own root store plus those intermediates. Normal TLS verification
 *      (chain to a trusted root, hostname, dates) still applies; nothing is ever trusted blindly.
 */
import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';
import { X509Certificate } from 'node:crypto';

const CHAIN_ERRORS = new Set(['UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY', 'UNABLE_TO_GET_ISSUER_CERT']);
export const isChainError = (e: any) => CHAIN_ERRORS.has(e?.cause?.code) || CHAIN_ERRORS.has(e?.code);

let roots: X509Certificate[] | null = null;
const rootCerts = () => (roots ??= tls.rootCertificates.map((pem) => new X509Certificate(pem)));
const signedByRoot = (c: X509Certificate) => rootCerts().some((r) => c.checkIssued(r) && c.verify(r.publicKey));

function isPrivate(ip: string) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') || (v.startsWith('::ffff:') && isPrivate(v.slice(7)));
}

/** The server's own certificate, read without trusting it (only to find where its issuer lives). */
function peerCertificate(host: string): Promise<X509Certificate> {
  return new Promise((resolve, reject) => {
    const s = tls.connect({ host, port: 443, servername: host, rejectUnauthorized: false }, () => {
      const raw = s.getPeerCertificate()?.raw;
      s.end();
      raw ? resolve(new X509Certificate(raw)) : reject(new Error('no certificate'));
    });
    s.setTimeout(10_000, () => { s.destroy(); reject(new Error('timeout')); });
    s.on('error', reject);
  });
}

const issuerUrl = (c: X509Certificate) => c.infoAccess?.split('\n').map((l) => l.match(/^CA Issuers - URI:(\S+)/)?.[1]).find(Boolean) ?? null;

/** Downloads one CA certificate (DER or PEM) from a public CA repository. */
async function downloadCert(raw: string): Promise<X509Certificate> {
  const u = new URL(raw);
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('bad AIA link');
  const addrs = await dns.lookup(u.hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivate(a.address))) throw new Error('AIA host not public');
  const body = await new Promise<Buffer>((resolve, reject) => {
    const req = (u.protocol === 'https:' ? https : http).get(u, { timeout: 8000, headers: { 'User-Agent': 'NexStepBot/1.0' } }, (res) => {
      if ((res.statusCode ?? 0) >= 300) { res.resume(); reject(new Error(`AIA ${res.statusCode}`)); return; }
      const chunks: Buffer[] = []; let size = 0;
      res.on('data', (c: Buffer) => { size += c.length; if (size > 65_536) { req.destroy(); reject(new Error('AIA too large')); } else chunks.push(c); });
      res.on('end', () => resolve(Buffer.concat(chunks)));
    });
    req.on('timeout', () => req.destroy(new Error('AIA timeout')));
    req.on('error', reject);
  });
  return new X509Certificate(body);
}

const cache = new Map<string, { at: number; pems: string[] }>();

/** Intermediates that complete the chain of `host`, verified up to a trusted root. */
export async function missingIntermediates(host: string): Promise<string[]> {
  const hit = cache.get(host);
  if (hit && Date.now() - hit.at < 24 * 3600_000) return hit.pems;
  let current = await peerCertificate(host);
  const pems: string[] = [];
  for (let depth = 0; depth < 3 && !signedByRoot(current); depth += 1) {
    const url = issuerUrl(current);
    if (!url) throw new Error(`${host}: certificate has no issuer link`);
    const issuer = await downloadCert(url);
    if (!current.checkIssued(issuer) || !current.verify(issuer.publicKey)) throw new Error(`${host}: downloaded issuer did not sign the certificate`);
    if (!issuer.ca) throw new Error(`${host}: downloaded issuer is not a CA`);
    pems.push(issuer.toString());
    current = issuer;
  }
  if (!signedByRoot(current)) throw new Error(`${host}: chain does not reach a trusted root`);
  cache.set(host, { at: Date.now(), pems });
  return pems;
}

export interface SimpleResponse { status: number; location: string | null; contentType: string; read: () => Promise<string> }

/** One HTTPS GET (no redirect following) trusting Node's roots plus the verified intermediates. */
export async function getWithCompletedChain(u: URL, headers: Record<string, string>, maxBytes: number, timeoutMs = 20_000): Promise<SimpleResponse> {
  const extra = await missingIntermediates(u.hostname);
  return new Promise((resolve, reject) => {
    const req = https.get(u, { headers, ca: [...tls.rootCertificates, ...extra], servername: u.hostname, timeout: timeoutMs }, (res) => {
      const h = (k: string) => { const v = res.headers[k]; return Array.isArray(v) ? v[0] : v ?? null; };
      resolve({
        status: res.statusCode ?? 0,
        location: h('location'),
        contentType: h('content-type') ?? '',
        read: () => new Promise<string>((ok, bad) => {
          const chunks: Buffer[] = []; let size = 0;
          res.on('data', (c: Buffer) => { if (size < maxBytes) { chunks.push(c); size += c.length; } if (size >= maxBytes) res.destroy(); });
          res.on('end', () => ok(Buffer.concat(chunks).toString('utf8')));
          res.on('close', () => ok(Buffer.concat(chunks).toString('utf8')));
          res.on('error', bad);
        }),
      });
    });
    req.on('timeout', () => req.destroy(Object.assign(new Error('timeout'), { name: 'TimeoutError' })));
    req.on('error', reject);
  });
}
