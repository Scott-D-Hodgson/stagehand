import { describe, expect, it } from 'vitest';
import { splitNavigateAddress } from './navigateAddress';

describe('Navigate address entry', () => {
  it('separates HTTP and HTTPS protocols without changing the address', () => {
    expect(splitNavigateAddress('http://example.com/path?q=1')).toEqual({ protocol: 'http://', address: 'example.com/path?q=1' });
    expect(splitNavigateAddress('HTTPS://example.com')).toEqual({ protocol: 'https://', address: 'example.com' });
    expect(splitNavigateAddress('http://')).toEqual({ protocol: 'http://', address: '' });
  });
  it('leaves addresses and unsupported protocols intact for validation', () => {
    expect(splitNavigateAddress('example.com')).toEqual({ address: 'example.com' });
    expect(splitNavigateAddress('ftp://example.com')).toEqual({ address: 'ftp://example.com' });
    expect(splitNavigateAddress('http:/')).toEqual({ address: 'http:/' });
  });
});
