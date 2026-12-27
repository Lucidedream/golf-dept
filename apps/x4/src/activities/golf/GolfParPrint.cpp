#if CROSSPOINT_GOLF && FREEINK_DEVICE_X4PRO

#include "GolfParPrint.h"

#include <GfxRenderer.h>

#include <iterator>

#include "golf/GolfPaths.h"
#include "golf/assets/parPrints.h"

namespace golfart {
namespace fui = freeink::ui;

static_assert(std::size(PAR_HOME) == static_cast<unsigned>(golfseason::ParPrint::Count));
static_assert(std::size(PAR_SLEEP) == std::size(PAR_HOME));
static_assert(sizeof(PAR_HOME[0]) == PAR_WIDTH * PAR_HOME_HEIGHT / 8);
static_assert(sizeof(PAR_SLEEP[0]) == PAR_SLEEP_RECT.width * PAR_SLEEP_RECT.height / 8);

fui::BitmapRef parHomeScene(const golfseason::ParPrint print) {
  const auto index = static_cast<uint8_t>(print);
  if (index >= std::size(PAR_HOME)) return {};
  return {PAR_HOME[index], PAR_WIDTH, PAR_HOME_HEIGHT, fui::BitmapFormat::Mask1};
}

void drawParSleep(GfxRenderer& renderer) {
  const auto index = static_cast<uint8_t>(golfseason::monthlyPar(golfToday()).print);
  const fui::BitmapRef image{PAR_SLEEP[index], PAR_SLEEP_RECT.width, PAR_SLEEP_RECT.height, fui::BitmapFormat::Mask1};
  renderer.setOrientation(GfxRenderer::Orientation::Portrait);
  renderer.clearScreen();
  renderer.drawRect(18, 18, 444, 764, 3, true);
  renderer.drawRect(24, 24, 432, 752, 1, true);
  fui::forEachBitmapPixel(PAR_SLEEP_RECT, image, fui::BitmapMode::Center,
                          [&](int x, int y) { renderer.drawPixel(x, y, true); });
}

}  // namespace golfart
#endif
