#include "GolfReviewFormat.h"

#if defined(CROSSPOINT_GOLF)

#include <I18n.h>

#include <cstdio>
#include <cstring>

#include "golf/GolfStats.h"

GolfScoringFigures golfScoringFigures(const GolfRound& round) {
  GolfScoringFigures result;
  if (round.currentPlayer >= GolfRound::MAX_PLAYERS) return result;
  const auto& score = round.players[round.currentPlayer].score;
  snprintf(result.thru, sizeof(result.thru), "%u", static_cast<unsigned>(golfThru(round, score)));
  const auto hole = round.currentHole;
  // The par preview is only for the counters, not a score on the card.
  if (hole >= round.holeCount || !golfHoleEntered(score, hole)) {
    snprintf(result.hole, sizeof(result.hole), "%s", tr(STR_GOLF_EM_DASH));
    snprintf(result.stroke, sizeof(result.stroke), "%s", tr(STR_GOLF_EM_DASH));
    return result;
  }
  const auto strokes = golfHoleScore(round, score, hole);
  snprintf(result.stroke, sizeof(result.stroke), "%u", static_cast<unsigned>(strokes));
  const auto par = round.par[hole];
  if (par >= 3 && par <= 6) {
    golfFormatReviewToPar(static_cast<int16_t>(strokes - par), tr(STR_GOLF_EVEN), tr(STR_GOLF_TO_PAR_POSITIVE_FORMAT),
                          tr(STR_GOLF_TO_PAR_NEGATIVE_FORMAT), result.hole, sizeof(result.hole));
  } else {
    snprintf(result.hole, sizeof(result.hole), "%s", tr(STR_GOLF_EM_DASH));
  }
  return result;
}

GolfLiveFigures golfLiveFigures(const GolfRound& round, const GolfPlayer& player) {
  GolfLiveFigures result;
  const auto& score = player.score;
  const auto thru = golfThru(round, score);
  if (thru)
    snprintf(result.gross, sizeof(result.gross), "%u", static_cast<unsigned>(golfScore(round, score)));
  else
    snprintf(result.gross, sizeof(result.gross), "%s", tr(STR_GOLF_EM_DASH));
  snprintf(result.thru, sizeof(result.thru), tr(STR_GOLF_THRU_FORMAT), static_cast<unsigned>(thru),
           static_cast<unsigned>(round.holeCount));
  if (thru && golfHasPar(round)) {
    golfFormatReviewToPar(golfToPar(round, score), tr(STR_GOLF_EVEN), tr(STR_GOLF_TO_PAR_POSITIVE_FORMAT),
                          tr(STR_GOLF_TO_PAR_NEGATIVE_FORMAT), result.toPar, sizeof(result.toPar));
  } else {
    snprintf(result.toPar, sizeof(result.toPar), "%s", tr(STR_GOLF_EM_DASH));
  }
  return result;
}

const char* golfTeeDisplayLabel(const char* tee) {
  if (tee == nullptr || tee[0] == '\0') return tr(STR_GOLF_NOT_PLAY);
  if (strcmp(tee, "Blue") == 0) return tr(STR_GOLF_BLUE);
  if (strcmp(tee, "White") == 0) return tr(STR_GOLF_WHITE);
  return tee;
}

void golfFormatTeeList(const GolfCourse& teeSet, char* output, const size_t size) {
  if (output == nullptr || size == 0) return;
  output[0] = '\0';
  if (teeSet.teeCount == 0) {
    snprintf(output, size, "%s", tr(STR_GOLF_EM_DASH));
    return;
  }

  const char* join = tr(STR_GOLF_TEE_JOIN);
  const char* ellipsis = tr(STR_GOLF_ELLIPSIS);
  const size_t ellipsisLen = strlen(ellipsis);

  size_t used = 0;
  for (uint8_t i = 0; i < teeSet.teeCount; ++i) {
    char segment[48];
    const int written =
        snprintf(segment, sizeof(segment), "%s%s", i == 0 ? "" : join, golfTeeDisplayLabel(teeSet.tees[i].name));
    if (written < 0) break;
    const size_t segmentLen = static_cast<size_t>(written);
    const bool last = static_cast<uint8_t>(i + 1) == teeSet.teeCount;
    // Keep room for this segment, plus an ellipsis and NUL when more tees follow.
    if (used + segmentLen + (last ? 1 : ellipsisLen + 1) > size) {
      if (used + ellipsisLen + 1 <= size) memcpy(output + used, ellipsis, ellipsisLen + 1);
      return;
    }
    memcpy(output + used, segment, segmentLen + 1);
    used += segmentLen;
  }
}

size_t golfUtf8PrefixLength(const std::string_view text, const size_t limit) {
  if (text.size() <= limit) return text.size();
  size_t length = limit;
  while (length > 0 && (static_cast<uint8_t>(text[length]) & 0xC0U) == 0x80U) --length;
  return length;
}

bool golfPlayerNameHasVisibleText(const std::string_view name) {
  for (const char value : name) {
    const uint8_t byte = static_cast<uint8_t>(value);
    if (byte > 0x7FU ||
        (value != ' ' && value != '\t' && value != '\n' && value != '\r' && value != '\f' && value != '\v')) {
      return true;
    }
  }
  return false;
}

void golfFormatPlayerLabel(const uint8_t playerSlot, const char* playerName, const char* format, char* output,
                           const size_t size) {
  if (output == nullptr || size == 0) return;
  output[0] = '\0';
  if (format == nullptr) return;

  char boundedName[GolfPlayer::NAME_CAPACITY]{};
  const size_t sourceLength =
      playerName == nullptr ? 0 : strnlen(playerName, static_cast<size_t>(GolfPlayer::NAME_CAPACITY));
  size_t nameLength = sourceLength;
  if (nameLength >= sizeof(boundedName)) {
    nameLength = golfUtf8PrefixLength(std::string_view(playerName, sourceLength), sizeof(boundedName) - 1);
  }
  if (nameLength > 0) memcpy(boundedName, playerName, nameLength);

  while (true) {
    const int written = snprintf(output, size, format, static_cast<unsigned>(playerSlot) + 1U, boundedName);
    if (written >= 0 && static_cast<size_t>(written) < size) return;
    if (nameLength == 0) {
      output[size - 1] = '\0';
      return;
    }
    nameLength = golfUtf8PrefixLength(std::string_view(boundedName, nameLength), nameLength - 1);
    boundedName[nameLength] = '\0';
  }
}

void golfFormatReviewToPar(const int16_t value, const char* evenText, const char* positiveFormat,
                           const char* negativeFormat, char* output, const size_t size) {
  if (output == nullptr || size == 0) return;
  output[0] = '\0';
  if (value == 0) {
    if (evenText != nullptr) snprintf(output, size, "%s", evenText);
    return;
  }
  const char* format = value > 0 ? positiveFormat : negativeFormat;
  if (format != nullptr) snprintf(output, size, format, static_cast<int>(value));
}

void golfFormatRoundStatus(const GolfRound& round, const GolfPlayerScore& score, const char* evenText,
                           const char* positiveFormat, const char* negativeFormat, const char* statusFormat,
                           char* output, const size_t size) {
  if (output == nullptr || size == 0) return;
  output[0] = '\0';
  if (!golfHasPar(round)) {
    snprintf(output, size, "%u", static_cast<unsigned>(golfScore(round, score)));
    return;
  }
  char toPar[8];
  golfFormatReviewToPar(golfToPar(round, score), evenText, positiveFormat, negativeFormat, toPar, sizeof(toPar));
  if (statusFormat != nullptr) {
    snprintf(output, size, statusFormat, static_cast<unsigned>(golfScore(round, score)), toPar);
  }
}

void golfFormatReviewPercent(const uint16_t part, const uint16_t whole, const char* format, char* output,
                             const size_t size) {
  if (output == nullptr || size == 0) return;
  output[0] = '\0';
  if (format == nullptr) return;
  const uint16_t tenths =
      whole == 0 ? 0 : static_cast<uint16_t>((static_cast<uint32_t>(part) * 1000 + whole / 2) / whole);
  snprintf(output, size, format, static_cast<unsigned long>(tenths / 10), static_cast<unsigned long>(tenths % 10));
}

#endif
