# Clubhouse caddie personalities and personal game evidence

Every **Ask Caddie** request goes to the configured OpenClaw bridge, including
score questions, practice, club choices, memory questions and round reviews.
There is no keyword-matching chat engine, preset answer, offline chat fallback
or local club-choice state. An unavailable or invalid upstream reply remains
a failed request, not a successful synthetic answer.

Automatic non-chat tee briefings, hole feedback and final-hole feedback remain
offline and independent of Ask Caddie. They keep the selected round's caddie,
English advice and speech, and numeric score facts.

## Shared personalities

[`SOUL.json`](../apps/ios/ScorecardCore/Sources/ScorecardCore/Resources/SOUL.json)
is the editable shared definition for trusted bridge guidance, profile
headers and automatic offline cues. It is not a table of chat replies.
The model receives the actual question and produces the answer.

Hound is the default for legacy saved rounds and requests. He is calm and
conservative, plays percentages, favors broad targets and protects par.
Whippet is positive and bold, looking for a scoring chance supported by the
supplied measurements, reliable carries and a safe landing area. If attacking
is not realistic, he sets up the next chance. Neither may invent a carry,
condition, statistic or reachable target, or recommend a reckless shot.

For the same question, such as **“150 to pin”**, both identities now reach
OpenClaw. Their trusted SOUL guidance differs; no app-selected club or canned
sentence short-circuits the request. Practice drills in SOUL are coaching
guidance, not guaranteed model output. A scorecard's tee length is never
measured distance remaining, and current explicit facts take priority over
remembered golf values.

## Current-round facts and memory

`ParAdvice(round:slot:history:)` remains source-compatible, but deliberately
does not consume archived history. Its chat-answer methods, practice responses,
fallback and per-answer state have been removed. `ParAdvice.Recent` remains
Codable so older saved chat cards can still be read.

`ParAdvice.context(caddie:memory:)` supplies the exact allowlisted profile
header and anonymous current scorecard numbers for the selected slot:
hole number, known par, tee length, known stroke index, gross, relative score,
holes scored, putts, current-hole score and recorded fairway totals. Unknown
values stay unknown. It sends no player/course/tee names, identifiers, notes
or archived history.

Only when the UI explicitly passes memory does context include the bounded
normalized golf summary, at most 600 Unicode scalars. Passing `nil` sends no
profile values. The dedicated local Memory UI still handles review and
clearing; an Ask Caddie memory question is sent online like every other chat
question, with only the memory the user consented to include.

## All saved rounds: local performance profile

`GolfPerformanceProfile(history:)` analyzes **all valid scored cards** in the
selected `PlayerHistoryGroup`, including iPhone archives and locally synced
X4 QR cards. It has no first-five cap, network operation or persistent database.
`roundCount` counts scored card/slot selections, not unscored cards. Slots must
be enabled and match the group's exact golfer name. Other players' counters
are neither read into the profile nor transmitted.

The reusable structured profile exposes lifetime, last-10, last-5 and previous-5
hole measurements; separate 9/18-hole scoring series; complete-18 scheduled-nine
splits; and date-coverage counts. It computes:

- Completed 9- and 18-hole gross averages, best, range and population standard
  deviation, separately. Recent scoring windows contain only complete cards
  of that length, with actual `n`, never extrapolated partial scores. A
  recent-five versus previous-five score change requires five cards in each
  comparable window and no date ties across the window boundaries;
  courses/tees are not normalized.
- Played versus scheduled hole coverage, including partial cards; known-par
  relative score, eagle-or-better/birdie/par/bogey/double/triple-or-worse
  distribution, and par-3/4/5 gross performance.
- Recorded putts and zero-putt coverage; three-putt-or-worse rates over
  positive-putt holes. Zero may mean unrecorded, not a confirmed chip-in.
  FIR uses only recorded answers on known par-4/5 holes; missing answers are
  not misses. GIR uses canonical counter-based regulation logic on known
  par-3/4/5 holes with positive putts no greater than the inside-100 counter.
- Penalty strokes on scored holes only: hazard events cost one, OB events
  two. Inside-100 versus outside-100 measurements use the same evaluable
  positive-putt holes; **inside-100 already includes putts**, so the profile
  separates non-putting inside-100 strokes, outside-100 strokes and putts.
  Penalties stay separate. Inconsistent putting counters are excluded from
  GIR/zone comparisons, not silently repaired.
- Recovery after a double-or-worse: whether the next consecutive scored,
  known-par hole is bogey-or-better, plus its mean relative score. This never
  bridges unscored gaps or card boundaries. Nine splits use complete
  18-hole cards' scheduled first/second nine, not assumed course-front/back.

Recent measurements use nonfuture dated cards, newest first. Undated, invalidly
dated and future-dated scored cards still contribute to lifetime evidence but
not recent windows or the latest-card selection; coverage is explicit. Dates
are used **only locally**: neither exact dates nor date ranges appear in
summaries or outbound context. Same-day sequence is unknown; a stable local
file/slot tie-breaker makes results independent of input order. Repeated entries
for one file/slot count once; conflicting duplicate snapshots resolve to one
deterministic whole revision, never merged holes.

Rebuild the value from the current archive group after a QR import, local edit,
deletion or reload. There is no stale persistent profile to migrate. Existing
archive grouping uses exact names: different names stay separate, and the engine
does not guess aliases or merge a QR-truncated name with a longer iPhone name.
Likewise, distinct people with the same exact saved name cannot be disambiguated
without a separate identity mechanism.

## Consented, question-relevant context

The original API continues to omit history. The explicit new API is:

```swift
advice.context(
    caddie: selectedCaddie,
    memory: includeMemory ? memory : nil,
    performance: includeHistory ? performance : nil,
    question: originalQuestion,
    pastRound: false
)
```

Memory and performance consent are independent. `nil` sends no corresponding
values. A performance profile is not implicitly recovered from the legacy
`ParAdvice(..., history:)` argument. Selected-card reviews below remain scoped
only to their selected card.

`summary(for:)` produces compact **English factual evidence**, at most 1,500
Unicode scalars, never an answer. Empty or general questions such as
**"How well do you know my golf game?"** select an overview. Putting, driving,
approach, short-game, scoring, recovery and latest-round subjects prioritize
their relevant measurements; combined subjects retain their headline evidence.
Question text chooses evidence categories only and is never echoed into facts.
The original question still goes unchanged to OpenClaw.

Composed context preserves the selected SOUL header, anonymous current scorecard
and explicitly included normalized memory first. Historical evidence uses the
remaining portion of the existing **2,000-Unicode-scalar** budget. Complete
factual records and their sample sizes are kept together; numbers are never
sliced. An explicit omission line identifies space-limited history. The
`pastRound` flag marks supplied earlier scorecard details as past, not current
conditions. No names, filenames, local IDs, arbitrary notes, raw scorecards,
raw memories or exact round dates are included.

For the synthetic 24-card fixture (21 complete 18-hole cards, two complete
9-hole cards and one partial 18-hole card), scoring evidence includes:

```text
Saved history: 24 scored cards (1 partial), 399/414 holes; dated past 24, undated 0, future 0. Recent excludes undated/future.
Complete 18-hole: lifetime n=21 avg 83.0, best 73, range 73-93, SD 6.1. Dated last10 n=10 avg 77.5; last5 n=5 avg 75.0. Previous5 n=5 avg 80.0; change -5.0 strokes.
Complete 9-hole: lifetime n=2 avg 40.5, best 36, range 36-45, SD 4.5. Dated last10 n=2 avg 40.5; last5 n=2 avg 40.5.
```

For **"How was my last round?"**, the same fixture prioritizes:

```text
Latest dated card: partial 3/18, 12 gross, 6 recorded putts, penalties 0, three-putt+ 0/3 positive-putt holes; FIR 1/1, GIR 3/3; to-par E over 3 known-par holes.
```

These are context excerpts, not generated chat replies. Both caddies receive
the same numeric evidence; Hound's trusted policy favors percentage play and
avoiding costly holes, while Whippet looks for realistic scoring opportunities.
No live model output is asserted by these examples.

The bridge's shared assessment guidance requires sample sizes, limited-data
confidence and practical coaching based only on supplied facts. It must not
claim direct access to archives/devices, ask for already supplied statistics,
or request additional access. Missing history limits its claims rather than
triggering another data request. Recorded counters do not establish carries,
miss direction, lies, GPS distance, handicap or strokes gained.

## Selected post-round reviews

`CaddieRoundReview(round:slot:)` accepts a scored, enabled golfer on one selected
9- or 18-hole scorecard, including an archived iPhone round or a scorecard
synced from X4 Pro. It rejects empty, disabled or malformed selections.
It creates a concise English question asking OpenClaw for strengths,
costliest recorded holes or patterns, and one concrete practice priority.
It never generates the review answer locally.

Its context includes only facts derived from that selected scorecard:
complete/partial status and holes scored versus scheduled, gross, relative
score over the played holes with known par, recorded putts, penalty strokes,
FIR with answered eligible-hole denominators, derived GIR with known-par
denominators, three-putt counts, and bounded actual-hole highlights or
scheduled-nine splits. Missing fairway answers are not counted as misses.
Unscored-hole penalties are not attributed to the scored portion. Zero putt
counters may be unrecorded; derived GIR is labelled accordingly. It cannot
describe a partial scorecard as a complete round or infer missing stats.

Review context uses the same profile header and explicit memory-consent
rules as ordinary chat. The combined context stays within 2,000 Unicode
scalars; factual records are kept whole and lower-priority highlights/splits
may be omitted to reserve consented memory space. No full scorecards, other
golfers, names, filenames, dates, identifiers or raw notes are sent.

`CaddieRoundReview.reviewID(for:slot:)` is a **local-only** chat key containing
the archive filename, player slot and stable canonical-v6 scorecard revision.
It survives reloading and transient round IDs/cursor changes; scorecard edits
or a different file/slot get a separate review scope. `ParChat.Scope.reviewID`
is optional for old saves. Review history, follow-ups and replay require the
same golfer and exact review key, isolated from live/ordinary chat and other
cards. Ordinary golfer memory sharing and endpoint-filtered replay remain
unchanged. The key is never included in outbound context.

## Local coaching and native golf tools

Both personalities share the selected golfer’s local coaching plans. Only
the golfer can save a completed response as a recommendation, edit goals,
log practice or complete a plan. Optional before/after/between-round prompts
open an on-device editor without sending a question. The caddie who wrote
the recommendation remains attributed locally even after switching caddies.

The opt-in native tool protocol supplies facts only when requested by an
offered read-only function. The separately authorized `coaching_progress`
tool can supply anonymous focus, status, practice totals and dated-window
measures, without disclosing dates or private text. These are observations,
not evidence that practice caused a change. Progress is not included in the
legacy wire format or selected-card review. Neither caddie can change plans
or request arbitrary records. See [the function boundaries](../apps/caddie/README.md#phase-7-bounded-native-golf-functions-opt-in-rollout-not-deployed)
and [the local controls](../apps/ios/README.md#my-game-and-coaching).

## Verification and rollout

```sh
swift test --package-path apps/ios/ScorecardCore --filter 'GolfPerformanceProfileTests|GolfCourseHistoryTests|CaddieAdviceTests|CaddieRoundReviewTests|CaddieMemoryTests|CaddieCoachingTests|CaddieGolfToolsTests|ParTests|ParStreamingTests|ParChatHistoryTests'
swift run --package-path apps/ios/ScorecardCore ScorecardCoreCheck
node --test apps/caddie/test/*.test.cjs
```

Tests use synthetic data, URL-protocol fixtures and a loopback mock provider,
never a live model. Previously local question categories are forwarded with
both identities and both consent states; errors do not become local replies.
Review tests cover exact golfer selection, 9/18-hole and partial/unknown
scorecards, penalty math, valid FIR/GIR denominators, QR sync/reload, privacy,
stable revision scope and replay isolation.
Performance tests cover 24-card mixed-length history, exact numeric windows,
partial/unknown and inconsistent-counter coverage, zero denominators,
cross-golfer isolation, same-day ordering, future/undated limitations, QR
import deduplication and edit/deletion refresh. General and latest-round
questions retain history consent while excluding exact archive dates from
summaries, composed requests and mock OpenClaw payloads. Both identities and
independent history/memory consent are exercised for JSON and streaming.

The bridge defaults to `openclaw`, targeting the existing `openclaw/par` model
and gateway route. It does not infer a generic provider from other settings or
fall back after an error. Unrelated generic installations remain supported
only with explicit `CADDIE_ENGINE=openai`.

The default wire contract stays `{messages, context}` with existing auth, request
budgets, endpoint filtering and streaming. The authenticated, opt-in extension
adds `golf` only after negotiation. Existing OpenClaw deployments keep
their gateway/model routing and credentials. Restart the updated bridge with
the shared SOUL file at its repository-relative path; an older Hound-only
bridge remains wire-compatible but cannot guarantee Whippet's voice.
See the [bridge deployment notes](../apps/caddie/README.md).
No deployment or live provider evaluation is performed by these tests.
The new history facts are compatible with the deployed `{messages, context}`
wire format without gateway/model/key changes. Rebuilding the app enables local
profiles; restarting the updated bridge enables the stronger assessment
guidance. No archive upload, new server database or provider fallback is added.
