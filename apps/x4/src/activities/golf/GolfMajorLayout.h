#pragma once

#include "GolfUiLayout.h"
#include "golf/GolfSeason.h"

namespace golfui {

constexpr fui::Rect majorCounterDigits(const fui::Rect row, const bool focused) {
  // Keep the top label lane and five blank pixels before the bottom rule.
  const auto height = clampValue(scoringDigitHeight(row.height, focused), 1, maxValue(1, row.height - 30));
  const int top = minValue((row.height - height) / 2 + 12, row.height - height - 6);
  return {row.x, static_cast<int16_t>(row.y + top), row.width, height};
}

constexpr uint8_t personalYardageSlot(const GolfRound& round, const golfseason::Major major, const bool archived,
                                      const bool sharedYards) {
  if (archived || sharedYards || major != golfseason::Major::Pga || round.currentPlayer >= GolfRound::MAX_PLAYERS ||
      !round.holeCount || round.holeCount > GolfRound::MAX_HOLES)
    return GolfRound::NO_PLAYER;
  const auto& player = round.players[round.currentPlayer];
  if (!golfPlayerIsEnabled(player)) return GolfRound::NO_PLAYER;
  for (uint8_t hole = 0; hole < round.holeCount; ++hole) {
    if (!player.yards[hole]) return GolfRound::NO_PLAYER;
  }
  return round.currentPlayer;
}

struct MajorHoleBand {
  fui::Rect emblem{};
  fui::Rect hole{};
};

constexpr MajorHoleBand majorHoleBand(const fui::Rect band) {
  const auto card = scoringCardTarget(band);
  const auto side = clampValue(band.height - 10, 0, 48);
  const int16_t gap = 8;
  MajorHoleBand result;
  result.emblem = {static_cast<int16_t>(band.x + gap), static_cast<int16_t>(band.y + (band.height - side) / 2), side,
                   side};
  result.hole = inset(
      band, {0, static_cast<int16_t>(band.x + band.width - card.x + gap), 0, static_cast<int16_t>(side + 2 * gap)});
  return result;
}

struct MajorCardCell {
  bool inverse;
  bool parRule;
};

constexpr MajorCardCell majorCardCell(const golfseason::Major major, const bool portrait, const int field,
                                      const int entry, const int parField, const int currentEntry, const int entries) {
  const bool heading = portrait ? !entry : !field;
  const bool selected = !field && entry == currentEntry;
  const bool openTile = major == golfseason::Major::Open && entry == 10;
  return {selected ? !heading : heading || entry == entries - 1 || openTile,
          major == golfseason::Major::UsOpen && field == parField};
}

constexpr fui::Rect cardSummary(const fui::Rect table, const int rows, const int players, const int line) {
  const int height = (players + 1) * line + 4;
  if (!players || table.height - height - 8 < rows * maxValue(34, line + 2)) return {};
  return {table.x, static_cast<int16_t>(table.y + table.height - height), table.width, static_cast<int16_t>(height)};
}

}  // namespace golfui
