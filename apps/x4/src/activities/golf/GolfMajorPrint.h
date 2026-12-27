#pragma once

#include <FreeInkUICore.h>

#include <array>
#include <iterator>

#include "golf/GolfSeason.h"
#include "golf/assets/majorPrints.h"

namespace golfart {

static_assert(std::size(PRINTS) == static_cast<unsigned>(golfseason::Major::Count));
static_assert(std::size(WEEK_PRINTS) == std::size(PRINTS));

// Crop the native seals once, without the rules, laurels or halftone scene.
inline constexpr auto EMBLEMS = [] {
  constexpr int stride = WIDTH / 8;
  constexpr int bytes = CREST_HEIGHT / 8;
  static_assert(CREST_HEIGHT % 8 == 0 && (WIDTH - CREST_HEIGHT) % 16 == 0);
  std::array<std::array<uint8_t, bytes * CREST_HEIGHT>, std::size(PRINTS)> icons{};
  for (size_t i = 0; i < icons.size(); ++i) {
    for (int y = 0; y < CREST_HEIGHT; ++y) {
      for (int x = 0; x < bytes; ++x) {
        icons[i][y * bytes + x] = PRINTS[i][y * stride + (stride - bytes) / 2 + x];
      }
    }
  }
  return icons;
}();

constexpr freeink::ui::BitmapRef majorEmblem(const golfseason::Major major) {
  const auto index = static_cast<uint8_t>(major);
  if (index >= EMBLEMS.size()) return {};
  return {EMBLEMS[index].data(), CREST_HEIGHT, CREST_HEIGHT, freeink::ui::BitmapFormat::Mask1};
}

struct HomeSeason {
  golfseason::Edition edition{};
  uint16_t localDay = 0;
  uint32_t lastDateCheck = 0;

  void begin(bool readerHome);
  bool refreshDate();
};

void formatTiming(const golfseason::Edition& edition, char* output, size_t capacity);

// The native artwork starts with a 48 px seal and a 14 px gap above the halftone.
constexpr freeink::ui::BitmapRef homeScene(const golfseason::Edition& edition, const freeink::ui::Rect band) {
  constexpr int top = CREST_HEIGHT + 14;
  const auto index = static_cast<uint8_t>(edition.major);
  if (index >= std::size(PRINTS) || band.width < WIDTH || band.height < HEIGHT) return {};
  const auto* print = edition.tournamentWeek() ? WEEK_PRINTS[index] : PRINTS[index];
  return {print + top * WIDTH / 8, WIDTH, HEIGHT - top, freeink::ui::BitmapFormat::Mask1};
}

// The crest occupies the first rows of each print. Keep the halftone at native resolution.
constexpr freeink::ui::BitmapRef forBand(const uint8_t index, const freeink::ui::Rect band, const int spacing,
                                         const bool tournamentWeek = false) {
  const int available = band.height - 2 * spacing;
  if (band.width < CREST_HEIGHT || available < CREST_HEIGHT || index >= std::size(PRINTS)) return {};
  const auto height = band.width >= WIDTH && available >= HEIGHT ? HEIGHT : CREST_HEIGHT;
  return {tournamentWeek ? WEEK_PRINTS[index] : PRINTS[index], WIDTH, height, freeink::ui::BitmapFormat::Mask1};
}

struct Layout {
  freeink::ui::BitmapRef print{};
  freeink::ui::Rect illustration{};
  freeink::ui::Rect title{};
  freeink::ui::Rect timing{};
};

struct DashboardBands {
  freeink::ui::Rect quote{};
  freeink::ui::Rect season{};
};

constexpr DashboardBands dashboardBands(const freeink::ui::Rect band, const int spacing, const int captionHeight,
                                        const int quoteHeight) {
  const int minimum = captionHeight ? captionHeight + 2 * spacing : 0;
  if (!quoteHeight || band.height < minimum + quoteHeight) return {{}, band};

  const int preferred = CREST_HEIGHT + captionHeight + (captionHeight ? 3 : 2) * spacing;
  const int remaining = band.height - quoteHeight;
  const int seasonHeight = remaining < preferred ? remaining : preferred;
  const auto split = static_cast<int16_t>(band.bottom() - seasonHeight);
  return {{band.x, band.y, band.width, static_cast<int16_t>(split - band.y)},
          {band.x, split, band.width, static_cast<int16_t>(seasonHeight)}};
}

constexpr Layout layout(const golfseason::Edition& edition, const freeink::ui::Rect band, const int spacing,
                        const int titleHeight, const int timingHeight, const bool crestOnly = false) {
  Layout result;
  const int textHeight = titleHeight + timingHeight;
  const bool caption = edition.year && band.height >= textHeight + 2 * spacing;
  auto remaining = band;
  if (caption) remaining.height -= textHeight + spacing;
  result.print = forBand(static_cast<uint8_t>(edition.major), remaining, spacing, edition.tournamentWeek());
  if (crestOnly && result.print) result.print.height = CREST_HEIGHT;
  const int gap = caption && result.print ? spacing : 0;
  const int height = result.print.height + gap + (caption ? textHeight : 0);
  const auto top = static_cast<int16_t>(band.y + (band.height - height) / 2);
  result.illustration = {band.x, top, band.width, static_cast<int16_t>(result.print.height)};
  if (caption) {
    result.title = {band.x, static_cast<int16_t>(result.illustration.bottom() + gap), band.width,
                    static_cast<int16_t>(titleHeight)};
    result.timing = {band.x, result.title.bottom(), band.width, static_cast<int16_t>(timingHeight)};
  }
  return result;
}

}  // namespace golfart
