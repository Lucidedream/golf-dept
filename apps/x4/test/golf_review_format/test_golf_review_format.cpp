#include <gtest/gtest.h>

#include <cstring>
#include <memory>

#include "GolfNavigation.h"
#include "GolfReviewFormat.h"
#include "golf/GolfPenalty.h"
#include "golf/GolfScoringDisplay.h"

namespace {

constexpr char PLAYER_LABEL_FORMAT[] = "P%u %s";
constexpr char EVEN_TEXT[] = "E";
constexpr char POSITIVE_TO_PAR_FORMAT[] = "+%d";
constexpr char NEGATIVE_TO_PAR_FORMAT[] = "%d";
constexpr char ROUND_STATUS_FORMAT[] = "%u (%s)";

GolfRound makeRound() {
  GolfRound round{};
  initializeGolfPlayerDefaults(round);
  round.holeCount = 18;
  golfSetTee(round.players[0], "Blue");
  golfSetTee(round.players[1], "White");
  for (uint8_t hole = 0; hole < round.holeCount; ++hole) round.par[hole] = 4;
  return round;
}

TEST(GolfNavigation, FrontButtonsSwapButSideRowSemanticsRemainIndependent) {
  EXPECT_EQ(golfFrontNavDelta(false, true), -1);
  EXPECT_EQ(golfFrontNavDelta(false, false), 1);
  EXPECT_EQ(golfFrontNavDelta(true, true), 1);
  EXPECT_EQ(golfFrontNavDelta(true, false), -1);
}

TEST(GolfScoringFigures, PreviewDoesNotCountAndSkippingHolesDoesNotAdvanceThru) {
  auto round = makeRound();
  round.currentHole = 13;
  auto& score = round.players[0].score;
  ASSERT_TRUE(golfScoringHoleDisplay(round, score, 13).seeded);
  const auto empty = golfScoringFigures(round);
  EXPECT_STREQ(empty.thru, "0");
  EXPECT_STREQ(empty.hole, "—");
  EXPECT_STREQ(empty.stroke, "—");
  score.out100[2] = 7;
  const auto skipped = golfScoringFigures(round);
  EXPECT_STREQ(skipped.thru, "1");
  EXPECT_STREQ(skipped.hole, "—");
  EXPECT_STREQ(skipped.stroke, "—");
}

TEST(GolfScoringFigures, CurrentPlayerAndHoleAreIndependentOfRoundTotals) {
  auto round = makeRound();
  round.currentHole = 8;
  round.players[0].score.in100[8] = 3;
  auto& score = round.players[1].score;
  score.in100[0] = 7;
  score.in100[8] = 2;
  score.putts[8] = 2;
  score.out100[8] = 2;
  const auto first = golfScoringFigures(round);
  EXPECT_STREQ(first.thru, "1");
  EXPECT_STREQ(first.hole, "-1");
  EXPECT_STREQ(first.stroke, "3");
  round.currentPlayer = 1;
  const auto even = golfScoringFigures(round);
  EXPECT_STREQ(even.thru, "2");
  EXPECT_STREQ(even.hole, "E");
  EXPECT_STREQ(even.stroke, "4");
  round.par[8] = 3;
  EXPECT_STREQ(golfScoringFigures(round).hole, "+1");
  round.par[8] = 0;
  const auto unknown = golfScoringFigures(round);
  EXPECT_STREQ(unknown.thru, "2");
  EXPECT_STREQ(unknown.hole, "—");
  EXPECT_STREQ(unknown.stroke, "4");
}

TEST(GolfScoringFigures, PenaltiesCountOnceAndPuttsAreAlreadyInsideIn100) {
  auto round = makeRound();
  round.holeCount = 9;
  round.currentHole = 6;
  auto& score = round.players[0].score;
  score.putts[6] = score.in100[6] = 2;
  score.out100[6] = 1;
  ASSERT_EQ(golfAppendPenalty(score, 6, GolfField::Out100, GolfPenaltyKind::Hazard),
            GolfPenaltyMutationStatus::Changed);
  const auto hazard = golfScoringFigures(round);
  EXPECT_STREQ(hazard.thru, "1");
  EXPECT_STREQ(hazard.hole, "+1");
  EXPECT_STREQ(hazard.stroke, "5");
  ASSERT_EQ(golfAppendPenalty(score, 6, GolfField::Out100, GolfPenaltyKind::Ob), GolfPenaltyMutationStatus::Changed);
  const auto ob = golfScoringFigures(round);
  EXPECT_STREQ(ob.thru, "1");
  EXPECT_STREQ(ob.hole, "+4");
  EXPECT_STREQ(ob.stroke, "8");
}

TEST(GolfLiveFigures, CardKeepsRoundTotalsWithoutFalseEvenBeforePlayOrWithoutPar) {
  GolfRound round = makeRound();
  auto& player = round.players[0];
  const auto empty = golfLiveFigures(round, player);
  EXPECT_STREQ(empty.gross, "—");
  EXPECT_STREQ(empty.thru, "0/18");
  EXPECT_STREQ(empty.toPar, "—");
  player.score.in100[0] = 4;
  round.currentHole = 17;
  const auto even = golfLiveFigures(round, player);
  EXPECT_STREQ(even.gross, "4");
  EXPECT_STREQ(even.thru, "1/18");
  EXPECT_STREQ(even.toPar, "E");
  memset(round.par, 0, sizeof(round.par));
  const auto noPar = golfLiveFigures(round, player);
  EXPECT_STREQ(noPar.gross, "4");
  EXPECT_STREQ(noPar.toPar, "—");
}

TEST(GolfLiveFigures, PlayerSpecificSignedTotalsUseOnlyEnteredScores) {
  GolfRound round = makeRound();
  round.holeCount = 9;
  round.currentHole = 8;
  round.currentPlayer = 1;
  round.players[0].score.in100[8] = 3;
  round.players[1].score.out100[8] = 3;
  round.players[1].score.in100[8] = 2;
  round.players[1].score.in100[0] = 4;
  const auto first = golfLiveFigures(round, round.players[0]);
  const auto second = golfLiveFigures(round, round.players[round.currentPlayer]);
  EXPECT_STREQ(first.toPar, "-1");
  EXPECT_STREQ(second.gross, "9");
  EXPECT_STREQ(second.thru, "2/9");
  EXPECT_STREQ(second.toPar, "+1");
}

TEST(GolfHomeEntryDecision, LiveCommitMarkerWinsOverOldUnmarkedStateAfterMarkerWriteFailure) {
  constexpr bool indexCommitSucceeded = true;
  constexpr bool markerSerializationSucceeded = false;
  constexpr bool oldUnmarkedStateRemains = indexCommitSucceeded && !markerSerializationSucceeded;
  constexpr bool liveArchiveMarker = indexCommitSucceeded;
  constexpr bool cleanupSucceeded = false;

  constexpr GolfHomeEntryDecision decision =
      golfDecideHomeEntry(liveArchiveMarker, cleanupSucceeded, oldUnmarkedStateRemains, false, 18);
  EXPECT_FALSE(decision.loadState);
  EXPECT_TRUE(decision.cleanupOnly);
  EXPECT_FALSE(decision.showResume);
  EXPECT_FALSE(decision.showNew);
  EXPECT_FALSE(decision.stateError);
}

TEST(GolfReviewFormat, PlayerLabelsLeadWithStableSlotAndPreserveDuplicateNames) {
  char first[GOLF_PLAYER_LABEL_CAPACITY]{};
  char third[GOLF_PLAYER_LABEL_CAPACITY]{};
  golfFormatPlayerLabel(0, "Alex", PLAYER_LABEL_FORMAT, first, sizeof(first));
  golfFormatPlayerLabel(2, "Alex", PLAYER_LABEL_FORMAT, third, sizeof(third));

  EXPECT_STREQ(first, "P1 Alex");
  EXPECT_STREQ(third, "P3 Alex");
}

TEST(GolfReviewFormat, PlayerLabelsUseTheProvidedLocalizedFormat) {
  char output[GOLF_PLAYER_LABEL_CAPACITY]{};
  golfFormatPlayerLabel(1, "Alex", "[%u] %s", output, sizeof(output));

  EXPECT_STREQ(output, "[2] Alex");
}

TEST(GolfReviewFormat, PlayerLabelTruncationDoesNotSplitUtf8) {
  char output[6]{};
  golfFormatPlayerLabel(0, "éé", PLAYER_LABEL_FORMAT, output, sizeof(output));

  EXPECT_STREQ(output, "P1 é");
}

TEST(GolfReviewFormat, EmptyOrAsciiWhitespaceOnlyNamesAreNotVisible) {
  EXPECT_FALSE(golfPlayerNameHasVisibleText(""));
  EXPECT_FALSE(golfPlayerNameHasVisibleText(" \t\r\n\f\v"));
  EXPECT_TRUE(golfPlayerNameHasVisibleText(" Alex "));
  EXPECT_TRUE(golfPlayerNameHasVisibleText("李"));
}

TEST(GolfReviewFormat, StatusUsesTheExplicitPlayerScore) {
  GolfRound round = makeRound();
  round.currentPlayer = 0;
  round.players[0].score.in100[0] = 2;
  round.players[0].score.out100[0] = 2;
  round.players[1].score.in100[0] = 2;
  round.players[1].score.out100[0] = 4;

  char status[20]{};
  golfFormatRoundStatus(round, round.players[1].score, EVEN_TEXT, POSITIVE_TO_PAR_FORMAT, NEGATIVE_TO_PAR_FORMAT,
                        ROUND_STATUS_FORMAT, status, sizeof(status));

  EXPECT_STREQ(status, "6 (+2)");
}

TEST(GolfReviewFormat, ParFreeStatusSuppressesToPar) {
  GolfRound round = makeRound();
  memset(round.par, 0, sizeof(round.par));
  round.players[0].score.in100[0] = 2;
  round.players[0].score.out100[0] = 3;

  char status[20]{};
  golfFormatRoundStatus(round, round.players[0].score, EVEN_TEXT, POSITIVE_TO_PAR_FORMAT, NEGATIVE_TO_PAR_FORMAT,
                        ROUND_STATUS_FORMAT, status, sizeof(status));

  EXPECT_STREQ(status, "5");
}

TEST(GolfTeeDisplayLabel, TranslatesBuiltInTeesAndPassesFreeFormThrough) {
  EXPECT_STREQ(golfTeeDisplayLabel("Blue"), "Blue");
  EXPECT_STREQ(golfTeeDisplayLabel("White"), "White");
  EXPECT_STREQ(golfTeeDisplayLabel("Black"), "Black");
  EXPECT_STREQ(golfTeeDisplayLabel("Championship"), "Championship");
  EXPECT_STREQ(golfTeeDisplayLabel(""), "Not play");
  EXPECT_STREQ(golfTeeDisplayLabel(nullptr), "Not play");
}

TEST(GolfFormatTeeList, JoinsNamesAndEllipsizesWhenOverBudget) {
  auto storage = std::make_unique<GolfCourse>();
  auto& set = *storage;
  char out[24];

  golfFormatTeeList(set, out, sizeof(out));
  EXPECT_STREQ(out, "\xE2\x80\x94");  // em dash

  golfSetTeeString(set.tees[0].name, "Blue");
  golfSetTeeString(set.tees[1].name, "White");
  set.teeCount = 2;
  golfFormatTeeList(set, out, sizeof(out));
  EXPECT_STREQ(out, "Blue \xC2\xB7 White");

  golfSetTeeString(set.tees[2].name, "Black");
  golfSetTeeString(set.tees[3].name, "Red");
  set.teeCount = 4;
  golfFormatTeeList(set, out, sizeof(out));
  EXPECT_STREQ(out, "Blue \xC2\xB7 White\xE2\x80\xA6");  // "Blue · White" + ellipsis
}

}  // namespace
