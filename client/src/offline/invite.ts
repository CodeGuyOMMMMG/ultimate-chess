// Compact invite codes for the serverless "Link up" mode.
// Instead of shipping the full SDP (mostly boilerplate), we keep only the values
// that actually differ between peers and rebuild the SDP on the other side:
//   u = ice-ufrag   p = ice-pwd   f = sha-256 fingerprint
//   s = setup role  c = ICE candidate lines
// The payload is gzipped and base64url encoded.

export interface InvitePayload {
  type: RTCSdpType;
  ufrag: string;
  pwd: string;
  fingerprint: string;
  setup: string;
  candidates: string[];
}

function extract(sdp: string): InvitePayload | null {
  const lines = sdp.split(/\r\n|\n/);
  const get = (prefix: string) => lines.find((l) => l.startsWith(prefix))?.slice(prefix.length).trim() || '';
  const ufrag = get('a=ice-ufrag:');
  const pwd = get('a=ice-pwd:');
  const fingerprintLine = get('a=fingerprint:');
  const fingerprint = fingerprintLine.replace(/^sha-256\s+/i, '');
  const setup = get('a=setup:');
  const candidates = lines
    .filter((l) => l.startsWith('a=candidate:'))
    .map((l) => l.slice(2).replace(/\s+generation\s+\d+.*$/, '').trim());
  if (!ufrag || !pwd || !fingerprint) return null;
  return { type: 'offer', ufrag, pwd, fingerprint, setup, candidates };
}

export function parseSdp(desc: RTCSessionDescription | null): InvitePayload | null {
  if (!desc?.sdp) return null;
  const data = extract(desc.sdp);
  if (!data) return null;
  return { ...data, type: desc.type as RTCSdpType };
}

export function buildSdp(payload: InvitePayload): RTCSessionDescriptionInit {
  const lines = [
    'v=0',
    'o=- 4611731400430051336 2 IN IP4 127.0.0.1',
    's=-',
    't=0 0',
    'a=group:BUNDLE 0',
    'a=extmap-allow-mixed',
    'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
    'c=IN IP4 0.0.0.0',
    `a=ice-ufrag:${payload.ufrag}`,
    `a=ice-pwd:${payload.pwd}`,
    'a=ice-options:trickle',
    `a=fingerprint:sha-256 ${payload.fingerprint}`,
    `a=setup:${payload.setup || 'actpass'}`,
    'a=mid:0',
    'a=sctp-port:5000',
    'a=max-message-size:262144',
    ...payload.candidates.map((c) => `a=${c}`),
    'a=end-of-candidates',
    '',
  ];
  return { type: payload.type, sdp: lines.join('\r\n') };
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
  return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
}

async function gzip(text: string): Promise<Uint8Array> {
  if (typeof CompressionStream === 'undefined') return new TextEncoder().encode(text);
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(bytes: Uint8Array): Promise<string> {
  if (typeof DecompressionStream === 'undefined') return new TextDecoder().decode(bytes);
  try {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).text();
  } catch {
    // Not gzipped (older code or unsupported browser): treat as plain text.
    return new TextDecoder().decode(bytes);
  }
}

export async function encodeInvite(payload: InvitePayload): Promise<string> {
  const json = JSON.stringify(payload);
  const packed = await gzip(json);
  return toBase64Url(packed);
}

export async function decodeInvite(code: string): Promise<RTCSessionDescriptionInit> {
  const bytes = fromBase64Url(code.trim().replace(/\s+/g, ''));
  const json = await gunzip(bytes);
  const payload = JSON.parse(json) as InvitePayload;
  if (!payload.ufrag || !payload.pwd || !payload.fingerprint) throw new Error('Invalid invite code');
  return buildSdp(payload);
}
