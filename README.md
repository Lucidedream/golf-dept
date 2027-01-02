# Golf Dept.

Three ways to work with the same golf round. Scorecard records it on an e-ink
device, Clubhouse keeps the history on iPhone, and the web viewer opens a QR
report without an account.

| Area | Source | Start here |
| --- | --- | --- |
| Scorecard · X3, X4 and X4 Pro | [apps/x4](apps/x4) | `make deps` then `make x4pro` or `make x4` |
| Clubhouse · iOS | [apps/ios](apps/ios/README.md) | `make test-ios` or open `apps/ios/ScorecardApp/ScorecardApp.xcodeproj` |
| Bellwick · browser and iPhone | [apps/planner](apps/planner/README.md) | [Windows-to-iPhone workflow](docs/golf/BELLWICK-WORKFLOW.md) · `node apps/planner/test.cjs` |
| Web round viewer | [apps/web/r](apps/web/r) | `make web`, then open `http://127.0.0.1:8768/r/` |
| Compatibility | [formats](shared/formats/qr-export-format.md), [fixtures](shared/fixtures/qr) | `make test-web` |
| Courses and artwork | [courses](shared/courses/README.md), [artwork](shared/artwork), [sleep posters](docs/golf/assets/README.md) | `make test-tools` |

**Edit the app sources, not `dependencies/` or `build/`.** Only Scorecard
needs the CrossPoint checkout. Clubhouse and the web viewer can be developed
without fetching firmware dependencies.

## Building Scorecard

Use Git, Python 3, Make and the PlatformIO toolchain described by
[CrossPoint](https://github.com/crosspoint-reader/crosspoint-reader/tree/2.0.0).
To use a PlatformIO executable outside your PATH, pass `PIO=/path/to/pio`.

```sh
make deps                 # pinned CrossPoint plus its own FreeInk SDK
make prepare              # compose the project under build/x4
make x4pro                # prepare and build; never flashes
make x4                   # one firmware image for the X3 and button-only X4
```

The generated project is **disposable**. `make prepare` replaces it, retaining
the `.pio` cache. Keep work, device settings and any artifacts you want to
retain outside `build/x4`. To run an existing PlatformIO environment directly,
run `make prepare` first, then `cd build/x4` and run `pio run -e <environment>`.
Do not run preparation concurrently with a firmware build.

### Changing the integration

1. Golf-only code and tests live in `apps/x4/src` and `apps/x4/test`. Those
   paths are mirrored into the assembled project. The four Golf environments
   and Golf-only English labels have separate source files in `apps/x4`.
2. The six [integration patches](apps/x4/patches) cover the existing upstream
   files changed by Scorecard: app entry points and settings, controls, hardware,
   Home and themes, persistence, and test registration. Prefer adding behavior
   in the Golf directories. For an upstream touchpoint, edit the relevant
   patch, then run `make prepare` and inspect the generated file.
3. For an upstream upgrade, fetch and select a reviewed revision in
   `dependencies/crosspoint`. Stage **only** the new gitlink, then run `make deps`
   to align FreeInk with that revision. Review conflicting patches and the
   PlatformIO and translation insertion points. Test both boards before adopting
   the pin. Never update the SDK independently in the generated tree.

The initial pin is CrossPoint **2.0.0** (`42d58daa`), which pins FreeInk
`5e94fe74`. The dependency stays clean: preparation verifies both revisions,
exports their tracked files, applies the downstream changes in a temporary
directory, then installs the resulting project. An invalid pin, patch, insertion
point or source collision stops assembly before replacing the previous project.

## Checks and releases

- `make test-host` needs CMake, Ninja, a C++20 compiler, zlib, Python and Node.
  It runs the upstream and Scorecard host suites, including the QR round trip.
  The optional full-catalog check uses `GOLF_CATALOG_DIR` pointing to an
  external SD-layout export. Do not commit personal catalogs or rounds.
- `make test-web` uses Node 20+ and Python. `make test-tools` runs offline
  course tests with Pillow installed. `make test-ios` uses Swift 6;
  `make ios` builds the unsigned iPhone app with Xcode 26.1 or newer.
- `make test` combines the host, web, tools and Swift tests. Release automation
  builds both firmware targets and retains the existing `v<version>-golf.<N>`
  tag convention. See the [device checks](docs/golf/DEVICE-TEST-PLAN.md)
  for hardware verification.

The shared synthetic QR links exercise Formats 1 and 2 in C++, Swift and
JavaScript. Preserve the published `https://lucidedream.github.io/scorecard/r/#`
prefix: the original `scorecard` repository still hosts the viewer. A repository
move does not migrate GitHub Pages. This repo does not deploy to that site.
Keep `com.lucidedream.scorecard` and its separate `.preview` ID for iOS updates.
Keep local Xcode signing overrides in a Git-ignored `*.local.xcconfig`.

## Origin

This is a source snapshot of [Scorecard at f2bbd1eb](https://github.com/Lucidedream/scorecard/tree/f2bbd1eb),
including [Clubhouse Home and Major stamps](https://github.com/Lucidedream/scorecard/pull/1).
Older builds, development reports and history stay in the original repository.
The [firmware contracts](docs/golf/CONTRACTS-V2.md) use paths relative to the
assembled CrossPoint project unless noted otherwise. See [LICENSE](LICENSE)
and the [photo credits](docs/golf/assets/README.md) for attribution.
