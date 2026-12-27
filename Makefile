.DEFAULT_GOAL := help
PYTHON ?= python3
PIO ?= pio
JOBS ?= 4

.PHONY: help deps prepare x4 x4pro test test-host test-tools test-web test-ios ios web

help:
	@echo "Firmware: make deps, then make x4pro or make x4"
	@echo "Clubhouse: make test-ios or make ios (unsigned iOS build)"
	@echo "Round reports: make web (http://127.0.0.1:8768/r/)"
	@echo "Checks: make test-host, test-tools, test-web, test-ios, or test (all)"

deps:
	git submodule update --init --depth 1 -- dependencies/crosspoint
	git -C dependencies/crosspoint submodule update --init --depth 1 -- freeink-sdk

prepare:
	$(PYTHON) tools/prepare_x4.py

x4 x4pro: prepare
	cd build/x4 && $(PIO) run -e $(if $(filter x4pro,$@),golf-x4pro,golf) -j $(JOBS)

test: test-web test-tools test-host test-ios

test-host: prepare
	cmake -S build/x4/test -B build/host -G Ninja -DCMAKE_BUILD_TYPE=Release
	cmake --build build/host --parallel $(JOBS)
	ctest --test-dir build/host --output-on-failure -j $(JOBS)

test-tools:
	$(PYTHON) -m unittest discover -s tools -p 'test_*.py'

test-web:
	$(PYTHON) tools/sync_golf_report_labels.py --check
	node --test apps/web/test/*.test.cjs

test-ios:
	swift test --package-path apps/ios/ScorecardCore
	swift run --package-path apps/ios/ScorecardCore ScorecardCoreCheck

ios:
	xcodebuild -project apps/ios/ScorecardApp/ScorecardApp.xcodeproj -scheme Scorecard \
		-configuration Release -destination 'generic/platform=iOS' -derivedDataPath build/ios \
		CODE_SIGNING_ALLOWED=NO build

web:
	$(PYTHON) -m http.server 8768 --bind 127.0.0.1 --directory apps/web
