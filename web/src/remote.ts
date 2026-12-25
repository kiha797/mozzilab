// MozziRemote: 원격 접속 "소개" 서버 (Durable Object + 웹소켓)
// - 제어될 PC(호스트)는 켜져 있는 동안 /api/remote/host 에 연결해 둔다 (접속 번호마다 방 1개)
// - 접속하는 기기(뷰어: PC 브라우저 · 휴대폰)는 /api/remote/view 로 같은 방에 들어온다
// - 이 서버는 두 쪽의 메시지(비밀번호 확인 요청, WebRTC 연결 정보)를 서로 전달만 한다.
//   비밀번호 확인은 호스트 PC 가 직접 하고, 화면 · 마우스 · 키보드는 두 기기가 직접(WebRTC) 주고받는다.
import { DurableObject } from "cloudflare:workers";
import type { Env } from "./db";

const MAX_VIEWERS = 3;
const MAX_MSG = 64 * 1024;
const VIEWER_TYPES = new Set(["auth", "sdp", "ice", "bye"]);

const sha256 = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))]
    .map((b) => b.toString(16).padStart(2, "0")).join("");

export class RemoteRoom extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  private host(): WebSocket | undefined {
    return this.ctx.getWebSockets("host")[0];
  }

  private send(ws: WebSocket | undefined, msg: unknown) {
    try { ws?.send(JSON.stringify(msg)); } catch { /* 이미 끊김 */ }
  }

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get("Upgrade") !== "websocket") return new Response("websocket only", { status: 426 });
    const url = new URL(req.url);
    const role = url.pathname.endsWith("/host") ? "host" : "view";
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];

    if (role === "host") {
      // 처음 연결한 호스트의 열쇠를 기억해 두고, 다음부터는 같은 열쇠만 이 번호를 쓸 수 있다
      const key = url.searchParams.get("key") || "";
      const hash = await sha256(key);
      const saved = await this.ctx.storage.get<string>("key");
      if (key.length < 24 || (saved && saved !== hash)) {
        // 다른 PC 가 이미 쓰는 번호: 호스트 프로그램이 새 번호를 만들게 알려 준다
        this.ctx.acceptWebSocket(server, ["rejected"]);
        this.send(server, { type: "error", code: "id-taken" });
        server.close(4006, "id taken");
        return new Response(null, { status: 101, webSocket: client });
      }
      if (!saved) await this.ctx.storage.put("key", hash);
      for (const old of this.ctx.getWebSockets("host")) {
        try { old.close(4000, "replaced"); } catch { /* 무시 */ }
      }
      this.ctx.acceptWebSocket(server, ["host"]);
      this.send(server, { type: "ready", viewers: this.ctx.getWebSockets("viewer").length });
      return new Response(null, { status: 101, webSocket: client });
    }

    // 뷰어: 너무 자주 들어오면(비밀번호 맞히기 시도) 잠시 막는다
    const now = Date.now();
    const joins = ((await this.ctx.storage.get<number[]>("joins")) || []).filter((t) => now - t < 10 * 60_000);
    this.ctx.acceptWebSocket(server, ["viewer"]);
    if (joins.length >= 30) {
      this.send(server, { type: "error", code: "busy" });
      server.close(4001, "busy");
      return new Response(null, { status: 101, webSocket: client });
    }
    await this.ctx.storage.put("joins", [...joins, now]);
    const host = this.host();
    if (!host) {
      this.send(server, { type: "error", code: "offline" });
      server.close(4002, "offline");
      return new Response(null, { status: 101, webSocket: client });
    }
    if (this.ctx.getWebSockets("viewer").length > MAX_VIEWERS) {
      this.send(server, { type: "error", code: "full" });
      server.close(4003, "full");
      return new Response(null, { status: 101, webSocket: client });
    }
    const id = "v" + crypto.randomUUID().slice(0, 8);
    server.serializeAttachment({ id });
    this.send(server, { type: "hello", id });
    this.send(host, { type: "join", from: id, ua: (req.headers.get("User-Agent") || "").slice(0, 200) });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== "string" || raw.length > MAX_MSG) return;
    let msg: Record<string, unknown>;
    try { msg = JSON.parse(raw); } catch { return; }
    if (this.ctx.getTags(ws).includes("host")) {
      // 호스트 → 특정 뷰어
      const to = String(msg.to || "");
      const target = this.ctx.getWebSockets("viewer").find((v) => (v.deserializeAttachment() as { id?: string })?.id === to);
      if (!target) return;
      delete msg.to;
      if (msg.type === "kick") {
        this.send(target, { type: "bye", reason: String(msg.reason || "") });
        try { target.close(4004, "kicked"); } catch { /* 무시 */ }
        return;
      }
      this.send(target, msg);
      return;
    }
    // 뷰어 → 호스트 (정해진 종류만)
    if (!VIEWER_TYPES.has(String(msg.type))) return;
    const from = (ws.deserializeAttachment() as { id?: string })?.id;
    if (!from) return;
    this.send(this.host(), { ...msg, from });
  }

  async webSocketClose(ws: WebSocket, code: number) {
    try { ws.close(code === 1005 ? 1000 : code, "bye"); } catch { /* 이미 닫힘 */ }
    if (this.ctx.getTags(ws).includes("host")) {
      if (this.host()) return; // 새 연결로 바뀐 경우
      for (const v of this.ctx.getWebSockets("viewer")) {
        this.send(v, { type: "error", code: "host-gone" });
        try { v.close(4005, "host gone"); } catch { /* 무시 */ }
      }
      return;
    }
    const from = (ws.deserializeAttachment() as { id?: string })?.id;
    if (from) this.send(this.host(), { type: "leave", from });
  }

  async webSocketError(ws: WebSocket) {
    await this.webSocketClose(ws, 1011);
  }
}

/** 접속 번호(9자리 숫자)인지 */
export const validRemoteId = (id: string | undefined | null) => !!id && /^\d{9}$/.test(id);

export const remoteRoom = (env: Env, id: string) => env.REMOTE.get(env.REMOTE.idFromName(`remote:${id}`));

/** WebRTC 연결에 쓸 서버 목록. Cloudflare TURN 키가 설정돼 있으면 중계 서버도 넣는다
 *  (회사 방화벽처럼 기기끼리 직접 연결이 안 되는 곳에서도 접속되게) */
export async function iceServers(env: Env): Promise<RTCIceServerLike[]> {
  const list: RTCIceServerLike[] = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }];
  if (env.TURN_KEY_ID && env.TURN_KEY_API_TOKEN) {
    try {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
        method: "POST",
        headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ttl: 4 * 3600 }),
      });
      if (r.ok) {
        const got = ((await r.json()) as { iceServers?: RTCIceServerLike | RTCIceServerLike[] }).iceServers;
        if (got) return Array.isArray(got) ? got : [list[0], got];
      } else {
        console.log("turn credentials failed", r.status);
      }
    } catch (e) {
      console.log("turn credentials failed", String(e));
    }
  }
  return list;
}

type RTCIceServerLike = { urls: string | string[]; username?: string; credential?: string };
