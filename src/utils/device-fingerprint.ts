import crypto from 'crypto';

export type FingerprintInput = {
  headers: {
    'user-agent'?: string;
    'accept-language'?: string;
    'sec-ch-ua-platform'?: string;
  };
  ip?: string;
};

export function generateDeviceFingerprint(
  input: FingerprintInput
): string {
  const raw = [
    input.headers['user-agent'] ?? '',
    input.headers['accept-language'] ?? '',
    input.headers['sec-ch-ua-platform'] ?? '',
    maskIp(input.ip ?? ''),
  ].join('|');

  return crypto.createHash('sha256').update(raw).digest('hex');
}

function maskIp(ip: string): string {
  if (ip.includes('.')) {
    return ip.split('.').slice(0, 3).join('.');
  }

  if (ip.includes(':')) {
    return ip.split(':').slice(0, 4).join(':');
  }

  return ip;
}
