// Serverless multiplayer for the offline build:
//  - Windows/tabs on the SAME computer find each other automatically (BroadcastChannel)
//  - Different computers connect directly with WebRTC by exchanging invite codes.
// No server is involved in either case.
import { useCallback, useEffect, useRef, useState } from 'react';
import { decodeInvite, encodeInvite, parseSdp } from './invite';

export type PeerStatus = 'idle' | 'host-waiting' | 'guest-reply' | 'connecting' | 'connected' | 'failed';

export interface PeerMessage {
  t: 'move' | 'chat' | 'reset' | 'hello' | 'seed';
  from?: string;
  to?: string;
  promotion?: string;
  text?: string;
  seed?: number;
  name?: string;
}

// WebRTC data channels and BroadcastChannel are used through this tiny interface.
interface Channel {
  send(data: string): void;
  onmessage: ((e: { data: string }) => void) | null;
  readyState: string;
  close(): void;
}

interface LocalPeer {
  id: string;
  name: string;
  seen: number;
}

interface LobbyMessage {
  t: 'hello' | 'bye' | 'connect';
  id: string;
  name: string;
  to?: string;
}

const LOBBY = 'uc-linkup-lobby';

class BcChannel implements Channel {
  private bc: BroadcastChannel;
  onmessage: ((e: { data: string }) => void) | null = null;
  readyState = 'open';
  constructor(name: string) {
    this.bc = new BroadcastChannel(name);
    this.bc.onmessage = (e) => this.onmessage?.({ data: String(e.data) });
  }
  send(data: string) { this.bc.postMessage(data); }
  close() { this.bc.close(); this.readyState = 'closed'; }
}

const ICE: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }],
};

async function encode(desc: RTCSessionDescription | null): Promise<string> {
  const payload = parseSdp(desc);
  if (!payload) throw new Error('Could not read the connection details');
  return encodeInvite(payload);
}

function waitForIce(pc: RTCPeerConnection): Promise<void> {
  return new Promise((resolve) => {
    if (pc.iceGatheringState === 'complete') return resolve();
    const check = () => {
      if (pc.iceGatheringState === 'complete') {
        pc.removeEventListener('icegatheringstatechange', check);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', check);
    setTimeout(resolve, 5000);
  });
}

function myIdentity(): { id: string; name: string } {
  let id = sessionStorage.getItem('uc-tab-id');
  let name = sessionStorage.getItem('uc-tab-name');
  if (!id) {
    id = `tab-${Math.random().toString(36).slice(2, 9)}`;
    sessionStorage.setItem('uc-tab-id', id);
  }
  if (!name) {
    name = `Window ${Math.floor(Math.random() * 900 + 100)}`;
    sessionStorage.setItem('uc-tab-name', name);
  }
  return { id, name };
}

export function usePeer(onMessage: (msg: PeerMessage) => void) {
  const [status, setStatus] = useState<PeerStatus>('idle');
  const [invite, setInvite] = useState<string | null>(null);
  const [role, setRole] = useState<'host' | 'guest' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [localPeers, setLocalPeers] = useState<LocalPeer[]>([]);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const channelRef = useRef<Channel | null>(null);
  const lobbyRef = useRef<BroadcastChannel | null>(null);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;
  const me = useRef(myIdentity());

  const handleData = useCallback((data: string) => {
    try {
      onMessageRef.current(JSON.parse(data));
    } catch {
      // ignore malformed messages
    }
  }, []);

  const attachChannel = useCallback((channel: Channel) => {
    channelRef.current?.close();
    channelRef.current = channel;
    channel.onmessage = (e) => handleData(e.data);
    setStatus('connected');
  }, [handleData]);

  // ---- Same-computer discovery (zero codes) ----
  useEffect(() => {
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel(LOBBY);
    } catch {
      return;
    }
    lobbyRef.current = bc;
    const peers = new Map<string, LocalPeer>();
    bc.onmessage = (e) => {
      let msg: LobbyMessage;
      try {
        msg = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (!msg?.id || msg.id === me.current.id) return;
      if (msg.t === 'bye') {
        peers.delete(msg.id);
        setLocalPeers([...peers.values()]);
        return;
      }
      if (msg.t === 'connect' && msg.to === me.current.id) {
        // Someone clicked Connect on us: join the shared session channel.
        const session = [me.current.id, msg.id].sort().join('~');
        const channel = new BcChannel(`uc-link-${session}`);
        attachChannel(channel);
        channel.send(JSON.stringify({ t: 'hello', name: me.current.name }));
        return;
      }
      peers.set(msg.id, { id: msg.id, name: msg.name || 'Another window', seen: Date.now() });
      setLocalPeers([...peers.values()]);
    };
    const announce = () => {
      const msg: LobbyMessage = { t: 'hello', id: me.current.id, name: me.current.name };
      bc?.postMessage(JSON.stringify(msg));
    };
    announce();
    const interval = setInterval(() => {
      announce();
      const now = Date.now();
      let changed = false;
      for (const [id, p] of peers) {
        if (now - p.seen > 5000) {
          peers.delete(id);
          changed = true;
        }
      }
      if (changed) setLocalPeers([...peers.values()]);
    }, 2000);
    const goodbye = () => {
      try {
        bc?.postMessage(JSON.stringify({ t: 'bye', id: me.current.id, name: me.current.name } satisfies LobbyMessage));
      } catch { /* closing */ }
    };
    window.addEventListener('beforeunload', goodbye);
    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', goodbye);
      goodbye();
      bc?.close();
    };
  }, [attachChannel]);

  const connectLocal = useCallback((peerId: string) => {
    const session = [me.current.id, peerId].sort().join('~');
    // Deterministic colors: the lower id hosts (white).
    setRole(me.current.id < peerId ? 'host' : 'guest');
    const channel = new BcChannel(`uc-link-${session}`);
    attachChannel(channel);
    lobbyRef.current?.postMessage(JSON.stringify({ t: 'connect', id: me.current.id, name: me.current.name, to: peerId } satisfies LobbyMessage));
    channel.send(JSON.stringify({ t: 'hello', name: me.current.name }));
  }, [attachChannel]);

  // ---- Different computers (invite codes) ----
  const setupRtcChannel = useCallback((dc: RTCDataChannel) => {
    const channel: Channel = {
      send: (data) => dc.send(data),
      onmessage: null,
      get readyState() { return dc.readyState; },
      close: () => dc.close(),
    };
    dc.onmessage = (e) => channel.onmessage?.({ data: String(e.data) });
    attachChannel(channel);
  }, [attachChannel]);

  const freshConnection = useCallback((r: 'host' | 'guest') => {
    channelRef.current?.close();
    pcRef.current?.close();
    const pc = new RTCPeerConnection(ICE);
    pcRef.current = pc;
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') setStatus('connected');
      if (pc.connectionState === 'failed') setStatus('failed');
    };
    setRole(r);
    setError(null);
    setInvite(null);
    return pc;
  }, []);

  const hostCreate = useCallback(async () => {
    try {
      const pc = freshConnection('host');
      setupRtcChannel(pc.createDataChannel('game', { ordered: true }));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIce(pc);
      setInvite(await encode(pc.localDescription));
      setStatus('host-waiting');
    } catch (e) {
      setError((e as Error).message);
      setStatus('failed');
    }
  }, [freshConnection, setupRtcChannel]);

  const guestJoin = useCallback(async (code: string) => {
    try {
      const pc = freshConnection('guest');
      pc.ondatachannel = (e) => setupRtcChannel(e.channel);
      await pc.setRemoteDescription(await decodeInvite(code));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitForIce(pc);
      setInvite(await encode(pc.localDescription));
      setStatus('guest-reply');
    } catch (e) {
      setError((e as Error).message);
      setStatus('failed');
    }
  }, [freshConnection, setupRtcChannel]);

  const hostAccept = useCallback(async (code: string) => {
    try {
      if (!pcRef.current) throw new Error('Create an invite first');
      await pcRef.current.setRemoteDescription(await decodeInvite(code));
      setStatus('connecting');
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  const send = useCallback((msg: PeerMessage) => {
    if (channelRef.current?.readyState === 'open') channelRef.current.send(JSON.stringify(msg));
  }, []);

  const reset = useCallback(() => {
    channelRef.current?.close();
    pcRef.current?.close();
    channelRef.current = null;
    pcRef.current = null;
    setStatus('idle');
    setInvite(null);
    setRole(null);
    setError(null);
  }, []);

  useEffect(() => () => {
    channelRef.current?.close();
    pcRef.current?.close();
  }, []);

  return { status, invite, role, error, localPeers, hostCreate, guestJoin, hostAccept, connectLocal, send, reset };
}
