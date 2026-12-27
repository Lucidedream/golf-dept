#pragma once

#include <I18n.h>

#include <array>

#include "golf/GolfSeason.h"

namespace golfseason {

inline constexpr auto THEME_LABELS = [] {
  std::array<StrId, MONTHLY_PAR + 1> labels{};
  labels[AUTOMATIC] = StrId::STR_GOLF_ART_AUTO;
  labels[choice(Major::Masters)] = StrId::STR_GOLF_MASTERS;
  labels[choice(Major::Pga)] = StrId::STR_GOLF_PGA;
  labels[choice(Major::UsOpen)] = StrId::STR_GOLF_US_OPEN;
  labels[choice(Major::Open)] = StrId::STR_GOLF_THE_OPEN;
  labels[ROTATE] = StrId::STR_GOLF_ART_ROTATE;
  labels[MONTHLY_PAR] = StrId::STR_GOLF_ART_MONTHLY;
  return labels;
}();

}  // namespace golfseason
