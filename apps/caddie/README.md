# Caddie OpenClaw bridge

The app offers **Hound** (calm, conservative, protects par) and **Whippet**
(positive, selective scoring). The OpenClaw agent ID stays `par` for
compatibility with existing deployments; personality never changes model routing.
**Ask Caddie** checks matching swing lessons and remembered cues on the phone
first. Other questions go through this service to OpenClaw by default, including
scores, club questions and round reviews. Automatic non-chat tee briefings and
hole feedback still work offline.

Node 20+, no dependencies. From the repository root:

```sh
node --test apps/caddie/test/*.test.cjs  # synthetic chat, loopback mock provider
node apps/caddie/server.cjs             # requires the environment below
```

The service listens only on `127.0.0.1:8787` (override `PORT` if needed).
Set `CADDIE_ACCESS_TOKEN` to a random app-only bearer token in the server's
environment, not in source control. Replace it and restart to revoke access.
OpenClaw is the default engine. A generic provider requires explicit selection
as described below; neither mode follows redirects or falls back to the other.

## Shared personalities and rollout

The editable source of truth is
[`SOUL.json`](../ios/ScorecardCore/Sources/ScorecardCore/Resources/SOUL.json).
SwiftPM bundles this file for automatic offline cues and the selected profile
header. Ask Caddie replies are generated online, not selected from these cues.
The bridge reads the **same file at startup**, relative to `server.cjs`, not the
working directory. Deploy the repository layout with both `apps/caddie/` and
`apps/ios/ScorecardCore/Sources/ScorecardCore/Resources/SOUL.json`; copying only
`server.cjs` is no longer sufficient. Restart the bridge after changing SOUL.
Rebuild the app to change its bundled automatic cues.

The legacy wire API remains `{messages, context}`; the optional negotiated golf
tool extension is described below. The app puts exactly one of these
allowlisted lines first in the existing bounded context:

```text
Playing style: Hound (conservative, protect par).
Playing style: Whippet (positive, selective scoring).
```

Only an exact first-line match selects a repository-owned profile. Missing,
modified or unknown headers fall back to Hound, including all legacy app
requests. Context and memory remain user-role background data, never copied
into the system instructions. The bridge does not accept a new persona field,
client system prompts, tool options, agent IDs or routing parameters.

**A bridge rollout is needed for authoritative online Whippet selection.**
The updated app can still call an already deployed Hound-only bridge: its
header expresses a factual playing-style preference in the old context field,
but that bridge's hardcoded Hound instructions may take precedence. Deploy this
bridge plus SOUL using the existing endpoint and credentials to align online
and offline personalities; no gateway agent, binding or model change is needed.
This change does not deploy anything.

The bridge now defaults to `openclaw` when `CADDIE_ENGINE` is omitted. Existing
explicit `CADDIE_ENGINE=openclaw` deployments keep the same routing and keys.
Missing gateway configuration fails startup; stale generic provider settings
are never a fallback. An unrelated installation intentionally using a generic
provider must explicitly set `CADDIE_ENGINE=openai` before updating.

## Notebook editing

Deploy the updated bridge and restart it at the existing `/v1/caddie` URL to
enable bilingual Swing Lessons and Swing Thoughts. No additional credentials
or model routing are required. Older bridges reject this request; the app can
still save the original locally.

An authenticated `POST` accepts an alternative body with exactly one `notebook`
object: `{"notebook":{"operation":"rewrite","language":"en","text":"..."}}`.
The only operations are `rewrite` and `translate`; the target is `en`, `zh-Hans`
or `zh-Hant`. Text must be nonblank and at most 6,000 Unicode scalars. The app
requests JSON and receives `{"reply":"..."}`. After review, the translation
request contains the approved rewrite instead of the original. Edits to finalized
bilingual entries use just one translation request with the user's exact edits
unless they explicitly request another rewrite. No chat context, golf
tools, profile or other notes are accepted. The editor uses a dedicated prompt,
not the English-only chat instructions. The bridge does not store drafts; the
configured model service may have its own retention policy.

## Chat memory

Memory is local. Only when the UI explicitly includes it does context append
the normalized golf summary (at most 600 Unicode scalars), never raw saved
messages, display names or the review fact list. The existing 2,000-scalar
context and eight-message request limits still apply. The bridge stores no
profile or conversation and adds no logging. See
[personality behavior and examples](../../docs/CADDIE_PERSONALITIES.md).
Post-round reviews send bounded aggregate facts for only the selected archived
golfer, including explicit partial-scorecard status, not full scorecards or
the local per-card chat identifier.

Ordinary chat can independently opt in to anonymous aggregates computed locally
from **all** of the selected golfer's scored iPhone/X4 history. The same context
budget prioritizes current scorecard facts and consented memory, then whole,
question-relevant history measurements with sample sizes and an omission notice
when needed. Completed 9/18 scoring stays separate; partial and missing-stat
coverage stays explicit. Exact round dates remain local even for latest-round
questions. No raw scorecards, archive identifiers or names are uploaded.

The updated bridge adds trusted guidance for evidence-based personal assessments,
limited-data confidence and practical coaching without claiming direct archive
access or requesting already supplied data. Context remains data, never new
system instructions. Restarting this bridge enables that guidance; the existing
OpenClaw gateway route, `openclaw/par`, credentials and `{messages, context}`
wire format do not change. There is no new server persistence or extra model
request. Synthetic Swift/Node tests cover independent memory/history consent,
both profiles, exact-date exclusion, JSON/streaming and upstream failure paths.

## Phase 7: bounded native golf functions (opt-in rollout, not deployed)

The official [OpenClaw Chat Completions documentation](https://docs.openclaw.ai/gateway/openai-http-api)
was checked on 2026-12-30 through its indexed official page (updated 2026-12-22;
direct HTTP/DNS access was unavailable in the implementation environment).
It documents `tools`, `tool_choice`, assistant `tool_calls`, matching
`role: "tool"` / `tool_call_id` follow-ups and streaming `delta.tool_calls`,
`finish_reason: "tool_calls"`, then `[DONE]`. This implementation uses those
**native function calls**, not a prompt-only imitation of function calling.
The installed production gateway version was not inspected or contacted.

The bridge defaults to tools **off**. When the operator has independently
verified that their installed gateway supports the documented API, they may
roll out the bridge including `golf-tools.cjs` and set `CADDIE_GOLF_TOOLS=1`.
Keep the existing `openclaw/par` route, `par` agent bindings, workspace and
general gateway tool deny policy unchanged. These are client-supplied golf
functions executed on the phone, not permission to enable OpenClaw filesystem,
shell, network, messaging, skills or other general tools.

The app probes authenticated `OPTIONS /v1/caddie`, which returns
`{"golfTools":1,"coachingProgress":1}` only for explicitly enabled OpenClaw configurations.
No evidence or model request is sent by negotiation. Old bridges/proxies
returning 404/405, disabled support, or failed negotiation use exactly the
existing consented `{messages, context}` request. There is no preset answer.
Only a 409 `{"error":"Golf tools unavailable"}` before any result permits
one legacy fallback. The bridge uses this for disabled support or a first
native upstream 400/422 identifying `tools` or `tool_choice` as an unknown or
unsupported parameter. Other 400/409/422 responses never trigger a resend.
Rejected native calls may still be logged or billed upstream;
no claim of exactly-once execution after an ambiguous upstream failure is made.
Timeouts, disconnects, malformed calls, 5xx responses and partially streamed
answers **never** trigger an automatic resend or provider fallback.

After negotiation the optional `golf` field is:

```json
{
  "version": 1,
  "available": ["profile_bag", "performance"],
  "results": []
}
```

Only tool names, not their data, are sent initially; the tool-mode context
contains the personality header and request type, not the legacy summary.
The bridge returns either the existing answer format or
`{"tool":{"name":"profile_bag","arguments":{}}}` (also a single SSE data frame
followed by `[DONE]`). The phone validates the entire call, rechecks permission,
selects the corresponding precomputed local result and resubmits the same
question with an appended `{"name":"profile_bag","facts":["..."]}` result.
The bridge reconstructs matching native assistant/tool message pairs with
request-local protocol call IDs; no golfer/card/chat/visit identifiers leave
the phone. The `facts` array is computed, bounded evidence, not arbitrary
model-selected text or an archive dump. Context, messages and tool results
remain data, never client-supplied system instructions.

| Offered function | Local boundary / existing permission |
| --- | --- |
| `profile_bag` | Normalized profile and carries only; memory sharing switch required. |
| `performance` | Selected golfer's anonymous local aggregates; independent performance sharing required. |
| `current_round` | Only the selected live golfer/hole/card already included by asking from that round. |
| `reviewed_round` | Only the explicitly opened eligible reviewed card/slot; comparison added only with its separate consent. |
| `course_history` | Performance permission plus an explicitly selected local course or the live course. |
| `hole_history` | Same permission, locally selected course and a user-specified hole or current live hole, compatible layouts only, never a model-selected hole. |
| `coaching_progress` | Separate coaching consent and a local plan required. Only anonymous practice totals, focus, status and recorded before/after measures for the ten newest plans. Never offered during a reviewed-card chat. |

The bridge advertises `coachingProgress: 1` alongside `golfTools: 1` only
when the existing rollout flag is enabled. A six-function bridge without
the extra capability can still use those six; progress is never appended to
the legacy context. No notes, goals, recommendations, reflections, attribution
or model writes are supported. Review requests may offer only `reviewed_round`
and the separately consented `profile_bag`, never live or unrelated archive
tools.
Names, notes, exact dates, archive/round identifiers, tee labels, full cards
and other golfers' counters are excluded from computed evidence. User-written
chat messages themselves retain the existing bounded chat behavior.

Each immutable evidence snapshot belongs to one send/retry. The UI checks the
selected golfer, live card/hole or reviewed revision, chat/turn, personality,
endpoint/token, scene/visit and all current sharing switches before every
request/result and before accepting output. A changed card or permission
invalidates the request; cancellation never resumes a tool exchange. Retry
starts fresh using current permission. Switching chats or leaving the visit
clears sharing. Replies made while private evidence sharing was enabled are
kept locally but never replayed as online history; unclassified legacy answers
remain readable locally and likewise are not replayed.

Limits: seven allowlisted zero-argument functions; one call per model turn;
three distinct results and at most four successful model calls; no repeated
functions; at most five POST attempts including a rejected negotiation fallback.
Each result has at most 24 facts, 2,000 Unicode scalars per fact and 8 KiB
encoded; the complete golf field is capped at 24 KiB. Existing 96 KiB requests,
eight messages, 2,000-scalar context, 500 output tokens, 64 KiB answer and
256 KiB upstream SSE bounds remain. The phone enforces a 60-second total
deadline including negotiation and cancels outstanding reads; each bridge
call retains its 20-second abort and disconnect propagation. Multiple calls
can incur additional gateway/provider cost. Parallel calls, mixed answer-text
plus tool-call turns, unknown arguments and malformed/incomplete calls fail
closed rather than executing partial requests.

Rollout order: run synthetic Node/Swift checks, stage the new bridge with the
flag off, permit the authenticated OPTIONS route at the proxy, verify native
support using synthetic data on an operator-controlled test gateway, then
explicitly enable the flag. Existing apps continue using the legacy body.
Rollback by removing the flag; subsequent requests use legacy summaries with
the same permissions. No production gateway config, credentials, real phone data,
provider calls, installation or deployment were used for this implementation.
Native behavior on an actual installed OpenClaw gateway remains an operator
rollout check, not a result of the mock tests.

Verification:

```sh
node --test apps/caddie/test/*.test.cjs
swift test --package-path apps/ios/ScorecardCore \
  --filter 'CaddieGolfToolsTests|ParStreamingTests|ParTests|ParChatHistoryTests|GolfCourseHistoryTests'
xcodebuild -project apps/ios/ScorecardApp/ScorecardApp.xcodeproj \
  -scheme Scorecard -configuration Debug -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```

The loopback mock gateway exercises actual request/tool/result/streamed-answer
HTTP flow, native fragments and invalid/disabled support. Swift URLProtocol
fixtures exercise the device exchange, no consent, old bridges, rejected
support, permission changes, cancellation, unknown tools/arguments, three-result
cap, stalled total deadline and anonymous selected-golfer snapshots.
On macOS with Node 20+ in `PATH`, `CaddieGolfToolsTests` also runs the actual
Swift-encoded request bytes through `test/ios-wire.cjs` and the loopback Node
bridge. An injected in-memory OpenClaw mock chooses coaching then bag, checks
the `openclaw/par` route and returns a streamed answer. No gateway or provider
is contacted.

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
node apps/caddie/server.cjs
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
  For optional golf-tool negotiation, also forward authenticated exact
  `OPTIONS /v1/caddie`; it carries no phone evidence and never calls OpenClaw.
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

## Explicit generic OpenAI-compatible provider (other installations)

Set `CADDIE_ENGINE=openai` explicitly and these server variables:

| Variable | Value |
| --- | --- |
| `CADDIE_API_URL` | Full HTTPS chat completions URL, e.g. `https://provider.example/v1/chat/completions`. |
| `CADDIE_MODEL` | Provider model supporting `messages` and `max_tokens`. |
| `CADDIE_API_KEY` | Provider API key, server only. |

This mode is never selected by a failed OpenClaw request or inferred from the
presence of generic provider settings. Leave this mode disabled for Clubhouse's
personal OpenClaw setup.

## App API (both engines)

Use the same HTTPS proxy rules above for either engine. The bridge forwards
chat and context to the selected engine without logging or storing them.
It never generates a successful local answer when the upstream is unavailable.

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
