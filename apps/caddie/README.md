# Caddie cloud service (optional)

The app calls the hound **Caddie**. The OpenClaw agent ID stays `par` for
compatibility with existing deployments.

Node 20+, no dependencies. From the repository root:

```sh
node --test apps/caddie/test/*.test.cjs  # synthetic chat, loopback mock provider
node apps/caddie/server.cjs             # requires the environment below
```

The service listens only on `127.0.0.1:8787` (override `PORT` if needed).
Set `CADDIE_ACCESS_TOKEN` to a random app-only bearer token in the server's
environment, not in source control. Replace it and restart to revoke access.
Choose **one** engine below. Neither follows redirects.

## Personal OpenClaw gateway

**1. Configure the gateway host.** For always-on access, the OpenClaw operator
runs the gateway, Caddie bridge and TLS reverse proxy on the Azure gateway host.
Only the authenticated Caddie API is public. The phone does not need a VPN,
an awake Mac or an SSH tunnel.

Keep the gateway private and use `gateway.auth.mode: "token"` with its token
supplied by `OPENCLAW_GATEWAY_TOKEN` or `gateway.auth.token`. Merge the following
into the existing OpenClaw configuration, preserving existing agents and channel
bindings. Use a fresh workspace without personal files, no channel bindings
for `par`, and a regular chat model without native tools or a coding harness.
The example inherits your configured default model.

```json
{
  "agents": {
    "entries": {
      "par": {
        "workspace": "~/.openclaw/workspace-par",
        "skills": [],
        "tools": {"deny": ["*"]}
      }
    }
  },
  "gateway": {
    "http": {"endpoints": {"chatCompletions": {"enabled": true}}}
  }
}
```

If your version uses `agents.list`, append `{"id":"par","workspace":"~/.openclaw/workspace-par","skills":[],"tools":{"deny":["*"]}}`
there instead of using `agents.entries`. With multiple agents, check that
existing channels explicitly route to their original agent. On the host, run
`openclaw config validate`, then `openclaw gateway restart`. See OpenClaw's
[agent settings](https://docs.openclaw.ai/gateway/config-agents/entries-and-multi-agent)
and [Chat Completions API](https://docs.openclaw.ai/gateway/openai-http-api).

**2. Run the bridge as a supervised, auto-starting service on that host.**
Inject `OPENCLAW_GATEWAY_TOKEN`
(the gateway's full operator credential) and **a different** `CADDIE_ACCESS_TOKEN`
using your secret manager. From the repository root, run:

```sh
CADDIE_ENGINE=openclaw node apps/caddie/server.cjs
```

The only plaintext upstream allowed is the default
`http://127.0.0.1:18789/v1/chat/completions`. For local development the bridge
can also run on a Mac with a local gateway or an SSH forward bound to that
loopback address. For a separate private HTTPS gateway instead,
set `CADDIE_OPENCLAW_URL=https://gateway.example/v1/chat/completions` (no query
or embedded credentials). Generic provider settings are ignored. The server
always targets `openclaw/par` and sends no `user` or session key, so each call
starts a fresh session using the supplied history. OpenClaw and its provider
may still retain transcripts.

**3. Publish only Caddie over HTTPS.** The operator chooses a DNS hostname and
configures a reverse proxy with a publicly trusted, renewing TLS certificate.
Use these rules for the Caddie host:

- Accept HTTPS on port 443. Forward only exact `POST /v1/caddie` requests
  without a query string to `http://127.0.0.1:8787/v1/caddie`, preserving the
  app's `Authorization`, `Content-Type` and `Accept` headers. Reject other methods and
  paths without redirects or a fallback route.
- For this route, disable response buffering, caching and compression at every
  proxy hop (for nginx: `proxy_buffering off; proxy_cache off; gzip off;`).
  Flush each event promptly and propagate client disconnects upstream. Do not
  retry a partially sent POST. The bridge also sends `X-Accel-Buffering: no`.
- Keep the gateway and control UI private. Never proxy them or expose raw
  ports `18789` or `8787`; bind both to loopback and block public ingress to
  both ports in Azure and on the host.
- Rate-limit each client using the trusted source IP, including unauthenticated
  requests. Return `429` for excess traffic. Cap bodies at 96 KiB, allow 5 seconds
  for headers and 10 seconds for uploads, and set a bounded upstream response
  timeout just above the bridge's 20-second provider deadline (e.g. 25 seconds).
- Disable request and credential logging across the proxy, ingress and diagnostics.
  Do not capture headers, chat, replies or tokens. Use aggregate metrics only.

Configure the phone with `https://<chosen-host>/v1/caddie` and **only**
`CADDIE_ACCESS_TOKEN`. Never put the operator token on the phone.

**Smoke checks after setup:** From outside the host, expect a valid TLS chain
and no redirect. The synthetic request below should return `401` without a
token or with an invalid token, and `200` with a nonempty `reply` using the
app token. Other paths (including `/` and `/v1/chat/completions`) and methods
must be rejected, and neither raw port should be reachable. Confirm oversized
bodies return `413`, excess requests return `429`, and logs contain no request
data or credentials.

## Generic OpenAI-compatible provider (default)

Leave `CADDIE_ENGINE` unset or set it to `openai`. Set these server variables:

| Variable | Value |
| --- | --- |
| `CADDIE_API_URL` | Full HTTPS chat completions URL, e.g. `https://provider.example/v1/chat/completions`. |
| `CADDIE_MODEL` | Provider model supporting `messages` and `max_tokens`. |
| `CADDIE_API_KEY` | Provider API key, server only. |

## App API (both engines)

Use the same HTTPS proxy rules above for either engine. The bridge forwards
chat and context to the selected engine without logging or storing them.

```http
POST /v1/caddie HTTP/1.1
Content-Type: application/json
Authorization: Bearer <app access token>

{"messages":[{"role":"user","content":"How should I play this hole?"}],"context":"Par 3, 170 yards from the tee."}
```

Send 1-8 recent `user` or `assistant` messages, ending with a `user` question.
Each nonblank message and the optional factual `context` are limited to 2,000
Unicode code points. Success: `200 {"reply":"..."}`. Errors use `{"error":"..."}`:
400 invalid chat/JSON, 401 invalid token, 404/405 wrong path/method, 413 body
over 96 KiB, 415 non-JSON media type, 502 provider failure or invalid response,
504 provider timeout. The service limits connections to 32, request reads to
10 seconds, and provider calls to 20 seconds and 500 output tokens. JSON replies
are capped at 64 KiB. Streaming allows 256 KiB of upstream SSE including frame
overhead and at most 64 KiB of reply text.

### Streaming replies

Send the same authenticated JSON POST with `Accept: text/event-stream` as the
sole media type. Do not add `stream` to the body. All other requests retain
the JSON API. The bridge requests `stream: true` upstream; a provider returning
JSON instead produces a single text delta without a second POST.

On success the bridge returns `200`, `Content-Type: text/event-stream; charset=utf-8`
and `Cache-Control: no-store, no-transform`. Each UTF-8 event ends with a blank
line. Append each `delta` exactly as received, including spaces:

```text
data: {"delta":"Aim"}

data: {"delta":" for the middle."}

data: [DONE]

```

Only `[DONE]` marks a complete answer. Errors before the first text use the
normal JSON status codes above. After streaming starts, an upstream failure,
timeout or truncated response ends with `data: {"error":"Caddie unavailable"}`
and a blank line, **without** `[DONE]`. Treat any disconnect without `[DONE]`
as incomplete. Cancel the HTTP request to stop generation.
