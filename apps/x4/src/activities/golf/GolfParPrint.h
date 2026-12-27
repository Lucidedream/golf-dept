#pragma once

#include <FreeInkUICore.h>

#include "golf/GolfSeason.h"

class GfxRenderer;

namespace golfart {

inline constexpr int16_t PAR_WIDTH = 400;
inline constexpr int16_t PAR_HOME_HEIGHT = 162;
inline constexpr freeink::ui::Rect PAR_SLEEP_RECT{40, 64, PAR_WIDTH, 672};

constexpr freeink::ui::Rect parHomeRect(const freeink::ui::Rect band) {
  if (band.width < PAR_WIDTH || band.height < PAR_HOME_HEIGHT + 48) return {};
  return {static_cast<int16_t>(band.x + (band.width - PAR_WIDTH) / 2),
          static_cast<int16_t>(band.y + band.height - PAR_HOME_HEIGHT - 2), PAR_WIDTH, PAR_HOME_HEIGHT};
}

freeink::ui::BitmapRef parHomeScene(golfseason::ParPrint print);
void drawParSleep(GfxRenderer& renderer);

}  // namespace golfart
