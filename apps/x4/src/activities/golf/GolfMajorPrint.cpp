#if CROSSPOINT_GOLF && FREEINK_DEVICE_X4PRO

#include "GolfMajorPrint.h"

#include <Arduino.h>
#include <I18n.h>
#include <esp_random.h>

#include <cstdio>

#include "CrossPointSettings.h"
#include "GolfStrings.h"
#include "activities/RenderLock.h"
#include "golf/GolfPaths.h"

namespace golfart {

void formatTiming(const golfseason::Edition& edition, char* output, const size_t capacity) {
  static constexpr StrId MONTHS[] = {StrId::STR_GOLF_APR, StrId::STR_GOLF_MAY, StrId::STR_GOLF_JUN, StrId::STR_GOLF_JUL,
                                     StrId::STR_GOLF_AUG};
  if (edition.month < 4 || edition.month > 8) {
    output[0] = '\0';
    return;
  }
  char status[40];
  if (edition.round() == 4) {
    snprintf(status, sizeof(status), "%s", tr(STR_GOLF_MAJOR_FINAL));
  } else if (edition.round()) {
    snprintf(status, sizeof(status), tr(STR_GOLF_MAJOR_ROUND_FORMAT), static_cast<unsigned>(edition.round()));
  } else if (edition.daysToStart == 1) {
    snprintf(status, sizeof(status), "%s", tr(STR_GOLF_MAJOR_TOMORROW));
  } else {
    snprintf(status, sizeof(status), tr(STR_GOLF_MAJOR_DAYS_FORMAT), static_cast<unsigned>(edition.daysToStart));
  }
  snprintf(output, capacity, tr(STR_GOLF_MAJOR_DATES_FORMAT), I18N.get(MONTHS[edition.month - 4]),
           static_cast<unsigned>(edition.openingDay), edition.openingDay + 3u, static_cast<unsigned>(edition.year),
           status);
}

void HomeSeason::begin(const bool readerHome) {
  localDay = golfToday();
  lastDateCheck = millis();
  // Only a new reader Home advances rotation. The dashboard keeps the matching crest.
  static uint8_t rotation = esp_random() % std::size(PRINTS);
  const auto preference = SETTINGS.golfMajorTheme;
  edition = golfseason::select(localDay, preference, static_cast<golfseason::Major>(rotation));
  if (readerHome && !edition.year && (preference == golfseason::ROTATE || preference == golfseason::AUTOMATIC)) {
    rotation = (rotation + 1) % std::size(PRINTS);
    edition.major = static_cast<golfseason::Major>(rotation);
  }
}

bool HomeSeason::refreshDate() {
  const uint32_t now = millis();
  if (SETTINGS.golfMajorTheme == golfseason::ROTATE || now - lastDateCheck < 30000) return false;
  lastDateCheck = now;
  const auto today = golfToday();
  if (today == localDay) return false;
  RenderLock lock;
  localDay = today;
  edition = golfseason::select(today, SETTINGS.golfMajorTheme, edition.major);
  return true;
}

}  // namespace golfart
#endif
