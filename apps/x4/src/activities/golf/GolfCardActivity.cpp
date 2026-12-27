#include "GolfCardActivity.h"

#if defined(CROSSPOINT_GOLF)

#include <GfxRenderer.h>
#include <HalDisplay.h>
#include <I18n.h>

#include <cstdio>

#include "GolfNavigation.h"
#include "GolfUiLayout.h"
#include "components/UITheme.h"
#include "fontIds.h"
#include "golf/GolfPenalty.h"
#include "golf/GolfRoundStore.h"
#include "golf/GolfStats.h"
#if FREEINK_DEVICE_X4PRO
#include "GolfMajorLayout.h"
#include "golf/GolfMajors.h"
#endif

namespace fui = freeink::ui;

#if FREEINK_DEVICE_X4PRO
void GolfCardActivity::setImprint(const char* filename, const uint8_t slot) {
  imprint = golfart::makeImprint(filename, round.dateYmd, slot, golfCompletedRound(round, slot));
}
#endif

void GolfCardActivity::onEnter() {
  Activity::onEnter();
  if (!archived) round = GOLF_ROUND_STORE.getRound();
#if FREEINK_DEVICE_X4PRO
  if (!archived) {
    season.begin(false);
    activeTab = round.currentHole / 9;
  }
#endif
  collectPlayers();
  resetUi();
  app.on(ACTION_TAB, &GolfCardActivity::tabTrampoline, this);
  app.setScreen(&GolfCardActivity::screenTrampoline, this);
  firstPaint = true;
  requestUpdate();
}

void GolfCardActivity::collectPlayers() {
  playerCount = 0;
  hasYards = true;
  for (uint8_t slot = 0; slot < GolfRound::MAX_PLAYERS; ++slot) {
    if (!golfPlayerIsEnabled(round.players[slot])) continue;
    playerSlots[playerCount] = slot;
    golfFormatPlayerLabel(slot, round.players[slot].name, tr(STR_GOLF_PLAYER_LABEL_FORMAT), playerLabels[playerCount],
                          sizeof(playerLabels[playerCount]));
    // Only unqualified yardage must be shared by all players.
    for (uint8_t h = 0; h < round.holeCount; ++h) {
      const auto yards = round.players[slot].yards[h];
      if (!yards || yards != round.players[playerSlots[0]].yards[h]) hasYards = false;
    }
    ++playerCount;
  }
  if (!playerCount) hasYards = false;
#if FREEINK_DEVICE_X4PRO
  yardageSlot = golfui::personalYardageSlot(round, season.edition.major, archived, hasYards);
  if (yardageSlot != GolfRound::NO_PLAYER) hasYards = true;
#endif
}

void GolfCardActivity::screenTrampoline(UiScreen& screen, void* user) {
  static_cast<GolfCardActivity*>(user)->buildScreen(screen);
}

void GolfCardActivity::tabTrampoline(const fui::ActionEvent& event, void* user) {
  if (event.value < 0 || event.value > 1) return;
  auto* self = static_cast<GolfCardActivity*>(user);
  {
    RenderLock lock(*self);
    self->activeTab = static_cast<uint8_t>(event.value);
  }
  self->app.clearTapFlash();
  self->requestUpdate();
}

void GolfCardActivity::changeTab(const int delta) {
  const uint8_t count = round.holeCount == 18 ? 2 : 1;
  if (count == 1) return;
  {
    RenderLock lock(*this);
    activeTab = static_cast<uint8_t>((activeTab + count + delta) % count);
  }
  requestUpdate();
}

void GolfCardActivity::loop() {
  const bool hasTabs = round.holeCount == 18;
  golfui::FooterInput input(
      mappedInput, {tr(STR_BACK), "", hasTabs ? tr(STR_GOLF_PREVIOUS_TAB) : "", hasTabs ? tr(STR_GOLF_NEXT_TAB) : ""});
  if (input.wasReleased(golfui::FooterAction::Back)) {
    finish();
    return;
  }
  const int swipeDelta = golfui::pagingSwipeDelta(mappedInput);
  if (swipeDelta != 0) {
    routeTouch(mappedInput);
    changeTab(swipeDelta);
    return;
  }
  const int frontDelta = input.releasedFrontNavigationDelta();
  if (frontDelta != 0) {
    changeTab(frontDelta);
    return;
  }
  if (mappedInput.wasReleased(MappedInputManager::Button::Up)) {
    changeTab(-1);
    return;
  }
  if (mappedInput.wasReleased(MappedInputManager::Button::Down) || input.wasReleased(golfui::FooterAction::Confirm)) {
    changeTab(1);
    return;
  }
  const auto route = routeTouch(mappedInput);
  if (route.routed && app.invalidated()) requestUpdate();
}

void GolfCardActivity::buildScreen(UiScreen& screen) {
  const auto& metrics = UITheme::getInstance().getMetrics();
  const auto chrome = golfui::chromeLayout(renderer, mappedInput, screen.frame().safeRect(), metrics.topPadding);
  screen.setContentMargin(chrome.contentMargins);
  const bool portrait = screen.body().width < screen.body().height;
#if FREEINK_DEVICE_X4PRO
  if (archived) {
    const auto gap = screen.theme().spaceMd;
    const int line = screen.target().lineHeight(screen.theme().smallText.font);
    const int rows =
        portrait ? golfui::portraitCardRowCount(round.holeCount) : 1 + hasYards + golfHasPar(round) + playerCount;
    const int tabs = round.holeCount == 18 ? (portrait ? 44 + gap : metrics.tabBarHeight + metrics.verticalSpacing) : 0;
    golfart::drawImprint(screen, imprint, rows * line + tabs + 2 * gap);
  }
#endif
  const auto body = screen.body();
  if (portrait) {
    const auto gap = screen.theme().spaceMd;
    screen.spacer(gap);
    if (round.holeCount == 18) {
      const auto seg = golfui::inset(screen.takeTop(44, gap), {0, gap, 0, gap});
      for (uint8_t i = 0; i < 2; ++i) {
        pillProps = {};
        pillProps.label = i == 0 ? tr(STR_GOLF_FRONT_NINE) : tr(STR_GOLF_BACK_NINE);
        pillProps.action = ACTION_TAB;
        pillProps.value = i;
        pillProps.inputMask = fui::InputTouch;
        pillProps.text = screen.theme().bodyText;
        pillProps.text.bold = true;
        pillProps.state = activeTab == i ? fui::StateSelected : fui::StateNormal;
        screen.button(pillProps, golfui::sortSegmentCell(seg, i));
      }
    }
    buildCard(screen, golfui::inset(screen.body(), {0, gap, gap, gap}), true);
    return;
  }

  const int16_t fontMinimum = screen.target().lineHeight(screen.theme().smallText.font);
  const auto layout = golfui::makeCardLayout(body, round.holeCount == 18, metrics.tabBarHeight, metrics.verticalSpacing,
                                             playerCount, golfHasPar(round), fontMinimum, hasYards);
  if (round.holeCount == 18) {
    segmentTabs[0] = {tr(STR_GOLF_FRONT_NINE), {}, {}, 0, activeTab == 0, true};
    segmentTabs[1] = {tr(STR_GOLF_BACK_NINE), {}, {}, 1, activeTab == 1, true};
    tabProps = {};
    tabProps.tabs = segmentTabs;
    tabProps.count = 2;
    tabProps.action = ACTION_TAB;
    tabProps.inputMask = fui::InputTouch;
    tabProps.text = screen.theme().smallText;
    tabProps.divider = true;
    fui::tabBar(screen.frame(), layout.tabs, tabProps);
  }
  buildCard(screen, layout.table, false);
}

void GolfCardActivity::drawScoreCell(fui::Rect cell, const uint8_t slot, const uint8_t hole) const {
  const auto& score = round.players[slot].score;
  const bool current = !archived && slot == round.currentPlayer && hole == round.currentHole;
  if (current) renderer.fillRect(cell.x, cell.y, cell.width, cell.height, true);
  if (score.penaltyCount[hole]) {
    const char* tag = golfObsForHole(score, hole) ? tr(STR_GOLF_OUT_OF_BOUNDS_SHORT_TAG) : tr(STR_GOLF_HAZARD_TAG);
    const int tagWidth = renderer.getTextWidth(SMALL_FONT_ID, tag, EpdFontFamily::BOLD);
    cell = golfui::cardScoreArea(cell, golfScoreVsPar(round, score, hole), tagWidth);
    renderer.drawText(SMALL_FONT_ID, cell.right() + 1, cell.y + 1, tag, !current, EpdFontFamily::BOLD);
  }
  golfui::drawHoleScore(renderer, cell, round, score, hole, !current, golfui::ScoreView::Compact);
}

#if FREEINK_DEVICE_X4PRO
void GolfCardActivity::drawLiveSummary(UiScreen& screen, const fui::Rect summary) const {
  const auto black = fui::Paint::solid(fui::Color::Black);
  auto& target = screen.target();
  const bool masters = season.edition.major == golfseason::Major::Masters;
  const bool open = season.edition.major == golfseason::Major::Open;
  const uint8_t columns = masters ? 4 : 3;
  auto style = screen.theme().smallText;
  style.maxLines = 1;
  for (uint8_t i = 0; i <= playerCount; ++i) {
    const auto row = golfui::evenRow(summary, playerCount + 1, i);
    GolfLiveFigures figures;
    if (i) figures = golfLiveFigures(round, round.players[playerSlots[i - 1]]);
    const char* values[] = {i ? playerLabels[i - 1] : tr(STR_GOLF_PLAYERS), i ? figures.gross : tr(STR_GOLF_GROSS),
                            i ? figures.thru : tr(STR_GOLF_THRU), i ? figures.toPar : tr(STR_GOLF_TO_PAR)};
    for (uint8_t col = 0; col < columns; ++col) {
      const auto cell = golfui::tileCell(row, columns, col);
      const bool inverse = open && col == 1;
      if (inverse) target.fill(cell, black);
      style.color = inverse ? fui::Color::White : fui::Color::Black;
      style.bold = !i || col == 1 || playerSlots[i - 1] == round.currentPlayer;
      style.align = col ? fui::TextAlign::Center : fui::TextAlign::Left;
      target.text(golfui::inset(cell, {0, 2, 0, 2}), values[col == columns - 1 ? 3 : col], style);
    }
    if (!i || masters) target.line({row.x, row.y}, {static_cast<int16_t>(row.right() - 1), row.y}, 1, black);
  }
  const auto bottom = static_cast<int16_t>(summary.bottom() - 1);
  target.line({summary.x, bottom}, {static_cast<int16_t>(summary.right() - 1), bottom}, 1, black);
}
#endif

void GolfCardActivity::buildCard(UiScreen& screen, fui::Rect table, const bool portrait) {
  const bool hasPar = golfHasPar(round);
  const uint8_t firstPlayer = 1 + hasYards + hasPar;
  const uint8_t fields = firstPlayer + playerCount;
  const uint8_t entries = golfui::portraitCardRowCount(round.holeCount);
  const uint8_t first = activeTab * 9;
  const auto black = fui::Paint::solid(fui::Color::Black);
  const auto white = fui::Paint::solid(fui::Color::White);
#if FREEINK_DEVICE_X4PRO
  const int currentEntry = static_cast<int>(round.currentHole) - first + 1;
  const bool livePro = !archived;
  if (!archived) {
    const auto summary = golfui::cardSummary(table, portrait ? entries : fields, playerCount,
                                             screen.target().lineHeight(screen.theme().smallText.font));
    if (!summary.empty()) {
      table.height = summary.y - table.y - 8;
      drawLiveSummary(screen, summary);
    }
  }
#else
  constexpr bool livePro = false;
#endif
  const auto cellAt = [&](const uint8_t field, const uint8_t entry) {
    if (portrait) {
      return golfui::portraitCardColumn(golfui::evenRow(table, entries, entry), field, hasPar, playerCount, hasYards,
                                        livePro);
    }
    // The landscape label takes two units; each hole and total takes one.
    auto row = golfui::evenRow(table, fields, field);
    const int16_t labelWidth = row.width * 2 / (entries + 1);
    if (!entry) return fui::Rect{row.x, row.y, labelWidth, row.height};
    return golfui::tileCell(golfui::inset(row, {0, 0, 0, labelWidth}), entries - 1, entry - 1);
  };

  for (uint8_t field = 0; field < fields; ++field) {
    const bool isPlayer = field >= firstPlayer;
    const bool isYards = hasYards && field == 1;
    uint8_t slot = isPlayer ? playerSlots[field - firstPlayer] : playerSlots[0];
    const char* label = field == 0 ? tr(STR_GOLF_HOLE) : isYards ? tr(STR_GOLF_YARDS_UNIT) : tr(STR_GOLF_PAR);
#if FREEINK_DEVICE_X4PRO
    char teeLabel[16];
    if (isYards && yardageSlot != GolfRound::NO_PLAYER) {
      slot = yardageSlot;
      snprintf(teeLabel, sizeof(teeLabel), tr(STR_GOLF_PLAYER_YARDS_FORMAT), slot + 1u);
      label = teeLabel;
    }
#endif
    const auto& player = round.players[slot];
    if (isPlayer) label = portrait ? player.name : playerLabels[field - firstPlayer];
    unsigned subtotal = 0;
    unsigned total = 0;
    for (uint8_t h = 0; field && h < round.holeCount; ++h) {
#if FREEINK_DEVICE_X4PRO
      if (!archived && isPlayer && !golfHoleEntered(player.score, h)) continue;
#endif
      const unsigned value = isPlayer  ? golfHoleScore(round, player.score, h)
                             : isYards ? player.yards[h]
                                       : round.par[h];
      total += value;
      if (h >= first && h < first + 9) subtotal += value;
    }
    for (uint8_t entry = 0; entry < entries; ++entry) {
      const bool sum = entry > 9;
      const bool last = entry == entries - 1;
      bool inverted = last || (!portrait && !field);
#if FREEINK_DEVICE_X4PRO
      const auto look = golfui::majorCardCell(season.edition.major, portrait, field, entry, hasPar ? 1 + hasYards : -1,
                                              currentEntry >= 1 && currentEntry <= 9 ? currentEntry : -1, entries);
      if (!archived) inverted = look.inverse;
#endif
      const auto cell = cellAt(field, entry);
      if (inverted) screen.target().fill(cell, black);
      screen.target().stroke(cell, inverted ? white : black, 1);
      auto inner = golfui::inset(cell, {1, 1, 1, 1});
#if FREEINK_DEVICE_X4PRO
      if (livePro && look.parRule && portrait) inner.width -= 2;
#endif
      const uint8_t hole = entry ? first + entry - 1 : first;
      if (entry && !sum && isPlayer) {
        drawScoreCell(inner, slot, hole);
        continue;
      }
      char buf[24];
      const char* text = label;
      if (sum && !field) {
        text = last ? tr(STR_GOLF_TOTAL_SHORT) : first ? tr(STR_GOLF_IN) : tr(STR_GOLF_OUT);
      } else if (entry) {
        unsigned value = last ? total : subtotal;
        if (!sum) value = field == 0 ? hole + 1 : isYards ? player.yards[hole] : round.par[hole];
        if (isPlayer && !value) {
          text = "·";
        } else {
          snprintf(buf, sizeof(buf), "%u", value);
          if (isPlayer && last && portrait && playerCount <= 2 && hasPar) {
            golfFormatRoundStatus(round, player.score, tr(STR_GOLF_EVEN), tr(STR_GOLF_TO_PAR_POSITIVE_FORMAT),
                                  tr(STR_GOLF_TO_PAR_NEGATIVE_FORMAT), tr(STR_GOLF_ROUND_STATUS_FORMAT), buf,
                                  sizeof(buf));
          }
          text = buf;
        }
      }
      auto style = screen.theme().smallText;
      style.align = fui::TextAlign::Center;
      style.bold = !field || !entry || sum;
      style.maxLines = 1;
      if (inverted) style.color = fui::Color::White;
      // Keep the slot visible when truncation would hide the end of a player's name.
      if (portrait && isPlayer && !entry && screen.target().measureText(style.font, text, style).width > inner.width) {
        text = playerLabels[field - firstPlayer];
      }
      screen.target().text(inner, text, style);
#if FREEINK_DEVICE_X4PRO
      if (!archived && look.parRule) {
        const auto rule = inverted ? white : black;
        const auto x = static_cast<int16_t>(portrait ? cell.right() - 3 : cell.x);
        const auto y = static_cast<int16_t>(portrait ? cell.y : cell.bottom() - 3);
        screen.target().fill({x, y, portrait ? int16_t{3} : cell.width, portrait ? cell.height : int16_t{3}}, rule);
      }
#endif
    }
  }
}

void GolfCardActivity::drawFooter() const {
  const bool hasTabs = round.holeCount == 18;
  golfui::drawFooter(
      renderer, mappedInput,
      {tr(STR_BACK), "", hasTabs ? tr(STR_GOLF_PREVIOUS_TAB) : "", hasTabs ? tr(STR_GOLF_NEXT_TAB) : ""});
}

void GolfCardActivity::render(RenderLock&&) {
  renderer.clearScreen();
  const auto& metrics = UITheme::getInstance().getMetrics();
  const auto layout = golfui::chromeLayout(renderer, mappedInput, metrics.topPadding);
  auto header = layout.header;
#if FREEINK_DEVICE_X4PRO
  if (!archived) {
    const fui::Rect seal{header.x, static_cast<int16_t>(header.y + (header.height - 36) / 2), 36, 36};
    fui::forEachBitmapPixel(seal, golfart::majorEmblem(season.edition.major), fui::BitmapMode::Contain,
                            [&](int x, int y) { renderer.drawPixel(x, y, true); });
    header = golfui::inset(header, {0, 0, 0, 40});
  }
#endif
  golfui::drawHeader(renderer, header, tr(STR_GOLF_APP_TITLE), round.courseName);
  renderUi();
  drawFooter();
  renderer.displayBuffer(firstPaint ? HalDisplay::HALF_REFRESH : HalDisplay::FAST_REFRESH);
  firstPaint = false;
}

#endif
