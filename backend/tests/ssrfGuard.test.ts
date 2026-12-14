import { describe, expect, it } from 'vitest';
import { SsrfBlockedError, validateOutboundUrl } from '../src/lib/ssrfGuard.js';

describe('validateOutboundUrl SSRF guard', () => {
  const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }];
  const privateLookup = async () => [{ address: '10.0.1.25', family: 4 }];
  const metadataLookup = async () => [{ address: '169.254.169.254', family: 4 }];

  it('allows valid public HTTPS URLs', async () => {
    const parsed = await validateOutboundUrl('https://api.example.com/v1/users', {
      allowLocalTargets: false,
      lookupFn: publicLookup,
    });
    expect(parsed.hostname).toBe('api.example.com');
  });

  it('blocks non-http protocols', async () => {
    await expect(
      validateOutboundUrl('file:///etc/passwd', {
        allowLocalTargets: false,
        lookupFn: publicLookup,
      })
    ).rejects.toThrow(SsrfBlockedError);
  });

  it('blocks cloud metadata IP even if local targets are allowed', async () => {
    await expect(
      validateOutboundUrl('http://169.254.169.254/latest/meta-data/', {
        allowLocalTargets: true,
        lookupFn: metadataLookup,
      })
    ).rejects.toThrow(SsrfBlockedError);
  });

  it('blocks localhost and private IPs when allowLocalTargets is false', async () => {
    await expect(
      validateOutboundUrl('http://localhost:4000/health', {
        allowLocalTargets: false,
        lookupFn: publicLookup,
      })
    ).rejects.toThrow(SsrfBlockedError);

    await expect(
      validateOutboundUrl('http://192.168.1.10/admin', {
        allowLocalTargets: false,
        lookupFn: publicLookup,
      })
    ).rejects.toThrow(SsrfBlockedError);
  });

  it('blocks DNS hostnames resolving to private IPs', async () => {
    await expect(
      validateOutboundUrl('https://internal-rebind.example.com/secret', {
        allowLocalTargets: false,
        lookupFn: privateLookup,
      })
    ).rejects.toThrow(SsrfBlockedError);
  });

  it('permits localhost when allowLocalTargets is explicitly enabled', async () => {
    const parsed = await validateOutboundUrl('http://localhost:5000/health', {
      allowLocalTargets: true,
      lookupFn: async () => [{ address: '127.0.0.1', family: 4 }],
    });
    expect(parsed.port).toBe('5000');
  });
});

