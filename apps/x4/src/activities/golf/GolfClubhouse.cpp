#if CROSSPOINT_GOLF && FREEINK_DEVICE_X4PRO

#include "GolfClubhouse.h"

#include <FreeInkUIIcon.h>
#include <GfxRenderer.h>
#include <I18n.h>

#include <cstdio>

#include "CrossPointSettings.h"
#include "GolfClubhouseLayout.h"
#include "GolfNavigation.h"
#include "GolfParPrint.h"
#include "GolfReviewFormat.h"
#include "GolfStrings.h"
#include "components/UITheme.h"
#include "components/icons/golfTileIcons.h"
#include "components/icons/listIcons.h"
#include "components/icons/scorecard.h"
#include "golf/GolfRoundStore.h"
#include "golf/GolfStats.h"

namespace fui = freeink::ui;

namespace {
constexpr fui::ActionId SELECT = 1;
constexpr auto BLACK = fui::Paint::solid(fui::Color::Black);
constexpr auto WHITE = fui::Paint::solid(fui::Color::White);

void describeLiveRound(char* output, const size_t size) {
  if (isGolfRoundDirty() || hasGolfRoundSaveFailed()) return;
  const auto preview = GOLF_ROUND_STORE.previewLiveRound();
  if (!preview) return;
  const auto& round = *preview;
  char status[24];
  const auto& score = round.players[round.currentPlayer].score;
  if (golfThru(round, score)) {
    golfFormatRoundStatus(round, score, tr(STR_GOLF_EVEN), tr(STR_GOLF_TO_PAR_POSITIVE_FORMAT),
                          tr(STR_GOLF_TO_PAR_NEGATIVE_FORMAT), tr(STR_GOLF_ROUND_STATUS_FORMAT), status,
                          sizeof(status));
  } else {
    snprintf(status, sizeof(status), "%s", tr(STR_GOLF_EM_DASH));
  }
  snprintf(output, size, tr(STR_GOLF_MENU_CONTEXT_FORMAT), round.currentHole + 1u, status);
}

void drawMonthlyPar(UiAppHost::UiScreen& screen, const fui::Rect band, const uint16_t localDay) {
  static constexpr StrId TITLES[] = {
      StrId::STR_GOLF_PAR_FROST,  StrId::STR_GOLF_PAR_HEART,   StrId::STR_GOLF_PAR_CLOVER,
      StrId::STR_GOLF_MASTERS,    StrId::STR_GOLF_PGA,         StrId::STR_GOLF_US_OPEN,
      StrId::STR_GOLF_THE_OPEN,   StrId::STR_GOLF_PAR_SUMMER,  StrId::STR_GOLF_PAR_CLUB,
      StrId::STR_GOLF_PAR_SPOOKY, StrId::STR_GOLF_PAR_HARVEST, StrId::STR_GOLF_PAR_CHRISTMAS};
  static constexpr StrId MONTHS[] = {StrId::STR_GOLF_JANUARY, StrId::STR_GOLF_FEBRUARY, StrId::STR_GOLF_MARCH,
                                     StrId::STR_GOLF_APRIL,   StrId::STR_GOLF_MAY,      StrId::STR_GOLF_JUNE,
                                     StrId::STR_GOLF_JULY,    StrId::STR_GOLF_AUGUST,   StrId::STR_GOLF_SEPTEMBER,
                                     StrId::STR_GOLF_OCTOBER, StrId::STR_GOLF_NOVEMBER, StrId::STR_GOLF_DECEMBER};
  static_assert(std::size(TITLES) == static_cast<unsigned>(golfseason::ParPrint::Count));
  static_assert(std::size(MONTHS) == 12);
  const auto edition = golfseason::monthlyPar(localDay);
  auto& target = screen.target();
  target.fill(band, WHITE);
  const auto scene = golfart::parHomeRect(band);
  auto header = band;
  if (!scene.empty()) {
    header.height = scene.y - band.y - 2;
    target.bitmap(scene, golfart::parHomeScene(edition.print), fui::BitmapMode::Center);
  }
  auto style = screen.theme().bodyText;
  style.color = fui::Color::Black;
  style.bold = true;
  style.align = fui::TextAlign::Center;
  style.maxLines = 1;
  const int16_t title = target.lineHeight(style.font);
  const int16_t line = target.lineHeight(screen.theme().smallText.font);
  const bool dated = edition.month && header.height >= title + line;
  if (dated) {
    header.y += (header.height - title - line) / 2;
    header.height = title;
  }
  target.text(header,
              edition.month ? I18N.get(TITLES[static_cast<uint8_t>(edition.print)]) : tr(STR_GOLF_CLUBHOUSE_LABEL),
              style);
  if (!dated) return;
  char date[48];
  snprintf(date, sizeof(date), tr(STR_GOLF_PAR_MONTH_FORMAT), I18N.get(MONTHS[edition.month - 1]),
           static_cast<unsigned>(edition.year));
  style.font = screen.theme().smallText.font;
  style.bold = false;
  target.text({header.x, header.bottom(), header.width, line}, date, style);
}

void drawEdition(UiAppHost::UiScreen& screen, const fui::Rect band, const golfseason::Edition& edition) {
  auto& target = screen.target();
  const auto scene = golfart::homeScene(edition, band);
  auto header = band;
  if (scene) {
    header.height -= scene.height + 4;
    target.bitmap({band.x, static_cast<int16_t>(header.bottom() + 2), band.width, static_cast<int16_t>(scene.height)},
                  scene, fui::BitmapMode::Center);
  }
  target.fill(header, WHITE);
  const auto side = static_cast<int16_t>(golfui::minValue(header.height - 8, golfart::CREST_HEIGHT));
  target.bitmap(
      {static_cast<int16_t>(header.x + 10), static_cast<int16_t>(header.y + (header.height - side) / 2), side, side},
      golfart::majorEmblem(edition.major), fui::BitmapMode::Contain, BLACK);
  auto text = golfui::inset(header, {0, 6, 0, static_cast<int16_t>(side + 22)});
  auto style = screen.theme().bodyText;
  style.color = fui::Color::Black;
  style.bold = true;
  style.align = fui::TextAlign::Left;
  style.maxLines = 1;
  const auto line = target.lineHeight(style.font);
  const auto small = target.lineHeight(screen.theme().smallText.font);
  const bool dated = edition.year && text.height >= line + small;
  if (dated) {
    text.y += (text.height - line - small) / 2;
    text.height = line;
  }
  target.text(text, I18N.get(golfseason::THEME_LABELS[golfseason::choice(edition.major)]), style);
  if (!dated) return;
  char timing[96];
  golfart::formatTiming(edition, timing, sizeof(timing));
  text.y += line;
  text.height = small;
  style.font = screen.theme().smallText.font;
  style.bold = edition.round() == 4;
  target.text(text, timing, style);
}

void drawTool(UiAppHost::UiScreen& screen, const fui::Rect cell, const int index, const bool selected,
              const freeink::Icon& icon, const char* label) {
  screen.frame().hit(cell, SELECT, index, fui::InputTouch);
  auto& target = screen.target();
  if (selected)
    target.fill(cell, BLACK);
  else
    target.stroke(cell, BLACK, 2);
  auto style = screen.theme().bodyText;
  style.bold = true;
  style.align = fui::TextAlign::Center;
  style.maxLines = 1;
  if (target.measureText(style.font, label, style).width > cell.width - 12) style.font = screen.theme().smallText.font;
  if (selected) style.color = fui::Color::White;
  const int16_t line = target.lineHeight(style.font);
  const int16_t top = cell.y + (cell.height - 32 - 6 - line) / 2;
  target.bitmap({cell.x, top, cell.width, 32}, fui::bitmapFromIcon(icon), fui::BitmapMode::Center,
                selected ? WHITE : BLACK);
  target.text(
      {static_cast<int16_t>(cell.x + 6), static_cast<int16_t>(top + 38), static_cast<int16_t>(cell.width - 12), line},
      label, style);
}
}  // namespace

GolfClubhouse::GolfClubhouse(GfxRenderer& renderer) : UiAppHost(renderer), renderer(renderer) {}

void GolfClubhouse::begin(const bool plugins, const bool opds) {
  hasPlugins = plugins;
  hasExtra = plugins || opds;
  describeLiveRound(resumeDetail, sizeof(resumeDetail));
  season.begin(true);
  resetUi();
  app.setScreen([](UiScreen& screen, void* user) { static_cast<GolfClubhouse*>(user)->draw(screen); }, this);
}

int GolfClubhouse::tapped(const MappedInputManager& input) {
  const auto touch = routeTouch(input);
  if (!touch.snap.touchReleased || touch.event.action != SELECT) return -1;
  app.clearTapFlash();
  return touch.event.value;
}

void GolfClubhouse::paint(const int selection) {
  selected = selection;
  renderUi();
}

void GolfClubhouse::draw(UiScreen& screen) {
  const auto layout = golfui::clubhouseLayout(
      screen.frame().safeRect(), UITheme::getInstance().getMetrics().homeTopPadding, resumeDetail[0] != '\0');
  auto& target = screen.target();
  screen.frame().hit(layout.hero, SELECT, 0, fui::InputTouch);
  if (SETTINGS.golfMajorTheme == golfseason::MONTHLY_PAR)
    drawMonthlyPar(screen, layout.print, season.localDay);
  else
    drawEdition(screen, layout.print, season.edition);
  target.stroke(layout.hero, BLACK, 2);

  const auto bar = layout.action;
  if (selected == 0)
    target.fill(bar, BLACK);
  else
    target.stroke(bar, BLACK, 2);
  const int16_t cy = bar.y + bar.height / 2;
  if (selected == 0) target.fill({static_cast<int16_t>(bar.x + 12), static_cast<int16_t>(cy - 20), 40, 40}, WHITE);
  renderer.drawIcon(ScorecardIcon, bar.x + 16, cy - 16, 32);
  auto title = screen.theme().titleText;
  title.bold = true;
  title.align = fui::TextAlign::Center;
  title.maxLines = 1;
  if (selected == 0) title.color = fui::Color::White;
  target.text(golfui::inset(bar, {0, 56, 0, 56}), tr(STR_GOLF_APP_TITLE), title);
  target.bitmap({static_cast<int16_t>(bar.right() - 40), bar.y, 24, bar.height},
                fui::bitmapFromIcon(icon_chevron_right_24), fui::BitmapMode::Center, selected == 0 ? WHITE : BLACK);

  if (!layout.resume.empty()) {
    screen.frame().hit(layout.resume, SELECT, 1, fui::InputTouch);
    if (selected == 1)
      target.fill(layout.resume, BLACK);
    else
      target.stroke(layout.resume, BLACK, 2);
    auto text = screen.theme().bodyText;
    text.bold = true;
    text.maxLines = 1;
    text.align = fui::TextAlign::Left;
    if (selected == 1) text.color = fui::Color::White;
    const auto row = golfui::inset(layout.resume, {0, 16, 0, 16});
    target.text(golfui::tileCell(row, 2, 0), tr(STR_GOLF_RESUME_ROUND), text);
    text.align = fui::TextAlign::Right;
    text.font = screen.theme().smallText.font;
    target.text(golfui::tileCell(row, 2, 1), resumeDetail, text);
  }

  uint8_t tool = 0;
  const auto add = [&](const freeink::Icon& icon, const char* label) {
    const int index = firstTool() + tool;
    drawTool(screen, golfui::clubhouseTool(layout.grid, hasExtra, tool++), index, selected == index, icon, label);
  };
  add(icon_folder_32, tr(STR_BROWSE_FILES));
  add(icon_library_32, tr(STR_LIBRARY));
  if (hasExtra) add(hasPlugins ? icon_blocks_32 : icon_wifi_32, hasPlugins ? tr(STR_PLUGINS) : tr(STR_OPDS_BROWSER));
  add(icon_upload_32, tr(STR_FILE_TRANSFER));
  add(icon_settings_32, tr(STR_SETTINGS_TITLE));
}

#endif
