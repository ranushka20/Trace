import dns from 'node:dns/promises';
import net from 'node:net';

export class SsrfBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SsrfBlockedError';
  }
}

const METADATA_HOSTS = new Set([
  '169.254.169.254',
  'metadata.google.internal',
  'metadata.goog',
  '100.100.100.200',
]);

const LOCAL_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
]);

function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map((p) => Number(p));
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function inCidr4(ip: string, base: string, maskBits: number): boolean {
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(base) & mask);
}

export function isMetadataIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (METADATA_HOSTS.has(normalized)) return true;
  if (net.isIPv4(normalized)) {
    return inCidr4(normalized, '169.254.0.0', 16);
  }
  if (net.isIPv6(normalized)) {
    // Cloud metadata IPv6 (AWS IMDSv2 fd00:ec2::254, link-local fe80::)
    return normalized.startsWith('fd00:ec2::') || normalized.startsWith('fe80:');
  }
  return false;
}

export function isPrivateOrLoopbackIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized.startsWith('::ffff:')) {
    return isPrivateOrLoopbackIp(normalized.slice(7));
  }

  if (net.isIPv4(normalized)) {
    return (
      inCidr4(normalized, '127.0.0.0', 8) ||
      inCidr4(normalized, '10.0.0.0', 8) ||
      inCidr4(normalized, '172.16.0.0', 12) ||
      inCidr4(normalized, '192.168.0.0', 16) ||
      inCidr4(normalized, '169.254.0.0', 16) ||
      inCidr4(normalized, '0.0.0.0', 8) ||
      inCidr4(normalized, '100.64.0.0', 10)
    );
  }

  if (net.isIPv6(normalized)) {
    return (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe80:')
    );
  }

  return false;
}

export interface TargetValidationOptions {
  allowLocalTargets: boolean;
  lookupFn?: (hostname: string) => Promise<Array<{ address: string; family: number }>>;
}

export async function validateOutboundUrl(
  rawUrl: string,
  options: TargetValidationOptions
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new SsrfBlockedError('Invalid URL format. Include http:// or https://.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new SsrfBlockedError('Only http:// and https:// protocols are permitted.');
  }

  if (parsed.username || parsed.password) {
    throw new SsrfBlockedError('Credentials embedded in URL are not allowed.');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!hostname) {
    throw new SsrfBlockedError('URL must include a valid hostname.');
  }

  if (METADATA_HOSTS.has(hostname)) {
    throw new SsrfBlockedError('Cloud metadata endpoints are blocked.');
  }

  if (!options.allowLocalTargets) {
    if (LOCAL_HOSTNAMES.has(hostname) || hostname.endsWith('.localhost') || hostname.endsWith('.local')) {
      throw new SsrfBlockedError(
        'Localhost and internal .local targets are blocked unless ALLOW_LOCAL_TARGETS=true is enabled.'
      );
    }
  }

  if (net.isIP(hostname)) {
    if (isMetadataIp(hostname)) {
      throw new SsrfBlockedError('Link-local / cloud metadata IP addresses are blocked.');
    }
    if (!options.allowLocalTargets && isPrivateOrLoopbackIp(hostname)) {
      throw new SsrfBlockedError(
        'Private and loopback IP addresses are blocked unless ALLOW_LOCAL_TARGETS=true is enabled.'
      );
    }
    return parsed;
  }

  const lookup =
    options.lookupFn ??
    (async (host: string) => dns.lookup(host, { all: true, verbatim: true }));

  try {
    const addresses = await lookup(hostname);
    for (const entry of addresses) {
      if (isMetadataIp(entry.address)) {
        throw new SsrfBlockedError('Target resolves to a blocked link-local/metadata IP.');
      }
      if (!options.allowLocalTargets && isPrivateOrLoopbackIp(entry.address)) {
        throw new SsrfBlockedError(
          'Target resolves to a private or loopback IP address (blocked by SSRF protection).'
        );
      }
    }
  } catch (err) {
    if (err instanceof SsrfBlockedError) throw err;
    // Allow fetch to surface clean DNS failure if lookup fails for non-SSRF reasons
  }

  return parsed;
}

