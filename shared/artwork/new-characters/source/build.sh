# Draws the P-shaped Par and Quadruple Bogey, and the Caddie, a hound: classic plus twelve monthly outfits. Usage: bash build.sh [season numbers]
# Gloves, shoes, eyes, hats, garments and palettes come from ../../par-family/source and ../../score-family/source.
cd "$(dirname "$0")"; OUT=${OUT:-..}; ART=${ART:-../..}
for f in par-family/source/parts.sh par-family/source/outfits.sh score-family/source/wardrobe.sh score-family/source/build.sh; do [ -f $ART/$f ] || { echo "Missing $ART/$f: it lives on the art/score-family branch" >&2; exit 1; }; . /dev/stdin <<<"$(grep -vE '^(cd |\. |for s in )' $ART/$f)"; done

# Lettering, centred on 0,0 at 100 units per em. Outlines from Yellowtail (Apache License 2.0).
WORD_Quad='M-56.8 29.1Q-56.4 29.5 -55.0 30.6Q-53.5 31.8 -52.9 32.3Q-52.3 32.7 -51.0 33.8Q-49.8 34.8 -49.1 35.2Q-48.4 35.7 -47.3 36.5Q-46.2 37.3 -45.5 37.6Q-44.8 38.0 -43.9 38.4Q-42.3 39.2 -40.9 39.2Q-39.6 39.2 -38.6 38.8Q-37.7 38.5 -37.4 38.1Q-37.1 37.7 -36.8 37.3Q-36.6 37.0 -36.3 37.0Q-35.7 37.0 -35.7 37.7Q-35.7 38.3 -36.4 39.5Q-37.1 40.7 -38.4 42.0Q-39.6 43.3 -42.7 44.6Q-45.7 46.0 -47.9 46.0Q-56.1 46.0 -71.1 28.6Q-75.8 30.8 -79.6 30.8Q-83.5 30.8 -86.6 27.3Q-89.7 23.9 -89.7 18.5Q-89.7 13.1 -85.9 5.1Q-78.9 -9.9 -67.0 -20.9Q-46.4 -39.8 -29.2 -39.8Q-21.3 -39.8 -17.4 -36.0Q-13.4 -32.2 -13.4 -26.7Q-13.4 -21.3 -15.7 -15.1Q-18.0 -8.9 -22.2 -2.3Q-26.4 4.3 -31.7 10.4Q-37.1 16.5 -43.7 21.5Q-50.3 26.5 -56.8 29.1ZM-22.2 -27.6Q-22.2 -31.9 -26.9 -31.9Q-35.5 -31.9 -44.5 -27.1Q-53.5 -22.3 -61.6 -14.4Q-69.6 -6.5 -74.9 3.0Q-80.2 12.4 -80.2 17.9Q-80.2 20.5 -79.0 21.5Q-76.2 21.5 -69.9 18.2Q-63.7 14.9 -58.9 9.5Q-58.4 9.0 -58.2 9.0Q-57.9 9.0 -57.8 9.2Q-57.7 9.3 -57.4 9.9Q-57.0 10.4 -56.7 11.0Q-56.0 12.5 -56.0 14.3Q-56.0 16.1 -57.3 18.2Q-58.6 20.2 -62.7 23.5Q-57.4 21.6 -48.1 12.4Q-38.8 3.1 -33.0 -5.1Q-27.2 -13.3 -24.7 -19.3Q-22.2 -25.3 -22.2 -27.6ZM17.7 14.7Q18.6 14.7 18.8 16.1Q19.0 17.5 19.0 19.0Q19.0 20.5 18.7 21.1Q17.3 23.8 12.5 27.8Q7.7 31.7 3.4 31.7Q0.8 31.7 -1.5 30.1Q-3.7 28.5 -3.7 24.6Q-3.7 20.6 -1.6 16.8Q-13.7 32.0 -20.6 32.0Q-23.3 32.0 -25.0 30.0Q-26.7 28.1 -26.7 26.0Q-26.7 23.9 -26.1 21.7Q-25.5 19.5 -24.9 17.7Q-24.2 16.0 -22.9 13.4Q-21.6 10.8 -21.0 9.6Q-20.4 8.5 -19.0 6.1Q-17.6 3.7 -15.3 -0.3Q-13.0 -4.3 -11.5 -6.2Q-10.1 -8.1 -8.6 -8.2Q-7.2 -8.2 -6.2 -7.0Q-5.1 -5.8 -5.1 -5.1Q-5.1 -4.4 -8.3 1.5Q-18.0 19.0 -18.0 21.8Q-18.0 22.6 -17.5 22.6Q-15.1 22.6 -5.8 12.4Q3.5 2.3 5.0 -0.6Q6.4 -3.4 7.8 -5.4Q9.2 -7.4 9.9 -7.8Q12.0 -9.2 15.3 -9.3Q15.9 -9.3 16.2 -9.2Q16.5 -9.2 16.8 -8.4Q17.2 -7.6 17.2 -7.2Q16.8 -5.8 13.4 0.1Q9.9 6.0 9.5 6.8Q3.8 18.7 3.8 22.3Q3.8 24.4 5.3 24.4Q8.2 24.0 12.2 19.8Q13.6 18.3 15.1 16.8Q16.5 15.2 16.8 14.9Q17.2 14.7 17.7 14.7ZM53.1 -7.1Q56.8 -7.1 56.8 -4.6Q56.8 -3.2 56.2 -2.6Q55.6 -1.9 53.5 1.7Q51.4 5.2 48.9 10.8Q46.4 16.4 45.7 20.4Q45.5 20.9 45.5 21.7Q45.5 24.4 47.0 24.4Q48.4 24.4 50.4 23.0Q52.4 21.7 54.0 20.1Q55.6 18.5 57.1 16.8Q58.5 15.2 58.8 14.9Q59.1 14.7 59.7 14.7Q60.6 14.7 60.8 16.1Q61.0 17.5 61.0 19.0Q61.0 20.5 60.7 21.1Q59.3 23.9 54.5 27.8Q49.7 31.7 45.8 31.7Q41.8 31.7 40.0 29.3Q38.1 26.9 38.1 24.0Q38.1 21.1 39.1 18.9Q35.1 24.2 29.8 27.9Q24.6 31.5 21.2 31.5Q17.9 31.5 15.8 29.5Q13.1 27.0 13.1 22.6Q13.1 18.2 15.1 13.7Q17.1 9.2 20.3 5.6Q23.5 1.9 27.4 -1.2Q35.5 -7.5 42.3 -7.5Q45.0 -7.5 46.6 -6.6Q48.3 -5.7 48.7 -4.4Q49.9 -6.2 50.7 -6.6Q51.5 -7.1 53.1 -7.1ZM46.6 -1.7Q38.3 -1.7 29.3 7.6Q26.2 10.9 23.5 15.5Q20.8 20.2 20.8 21.9Q20.8 23.6 21.8 23.6Q23.2 23.6 29.4 18.2Q35.7 12.8 37.7 10.3Q40.0 7.4 46.6 -1.7ZM109.3 -23.4Q98.2 -5.4 91.9 7.1Q85.6 19.5 85.6 22.1V22.5Q85.6 24.5 87.1 24.5Q88.5 24.5 90.6 23.1Q92.7 21.7 94.2 20.2Q95.8 18.6 97.4 16.9Q99.0 15.3 99.3 15.0Q99.7 14.7 100.2 14.7Q101.0 14.7 101.3 15.7Q101.5 16.8 101.5 18.6Q101.5 20.5 101.2 21.1Q99.8 23.8 95.0 27.8Q90.2 31.7 85.9 31.7Q78.6 31.7 78.6 25.5Q78.6 21.7 81.5 15.4Q77.5 20.5 73.4 24.1Q65.8 30.8 60.2 30.8Q57.1 30.8 55.6 28.6Q54.1 26.4 54.1 22.3Q54.1 18.1 57.3 12.4Q60.5 6.6 65.4 2.0Q70.2 -2.6 76.0 -5.7Q81.9 -8.8 86.8 -8.8Q88.4 -8.8 90.5 -6.9Q91.9 -9.2 95.7 -15.9Q107.7 -36.1 111.5 -40.5Q113.6 -43.2 117.9 -43.2Q118.8 -43.2 119.4 -42.6Q119.9 -42.0 119.9 -41.4Q119.9 -40.8 119.0 -39.2Q118.0 -37.5 114.6 -32.0Q111.2 -26.5 109.3 -23.4ZM87.5 -2.3Q80.5 -0.8 74.4 4.2Q68.4 9.2 65.3 14.6Q62.3 20.1 62.3 21.7Q62.3 23.3 63.0 23.3Q65.9 23.3 77.5 10.2Q83.3 3.8 87.5 -2.3Z'  # 189 wide
WORD_Par='M-43.8 -22.4Q-45.4 -21.2 -45.4 -19.8Q-45.4 -18.3 -43.2 -18.3Q-42.3 -18.3 -40.8 -18.9H-40.8Q-40.6 -18.9 -40.6 -17.9Q-40.6 -16.9 -40.7 -16.7Q-45.8 -13.1 -49.2 -13.1Q-52.7 -13.1 -54.3 -15.1Q-55.8 -17.0 -55.8 -20.2Q-55.8 -23.3 -52.4 -26.9Q-48.9 -30.4 -43.0 -33.4Q-37.2 -36.4 -28.5 -38.4Q-19.8 -40.3 -9.0 -40.3Q1.8 -40.3 9.1 -36.1Q16.3 -31.9 16.3 -26.5Q16.3 -21.1 12.5 -15.5Q8.8 -9.9 3.1 -5.8Q-2.6 -1.7 -9.5 0.9Q-16.5 3.6 -21.9 3.6Q-27.4 3.6 -30.4 -0.8Q-37.9 10.9 -40.5 15.1Q-43.1 19.4 -45.0 22.3Q-46.8 25.2 -47.8 26.9Q-48.8 28.5 -48.9 28.6Q-49.9 29.7 -51.0 29.7L-53.4 30.1L-54.6 30.0H-55.4Q-58.3 30.0 -58.3 28.2Q-58.3 25.9 -48.7 11.0Q-39.1 -4.0 -30.6 -16.2Q-22.0 -28.4 -20.6 -30.0Q-19.2 -31.5 -18.1 -31.7Q-17.0 -32.0 -14.6 -32.0H-12.1Q-11.5 -32.0 -11.5 -31.0Q-11.5 -30.0 -11.7 -29.6Q-16.0 -23.6 -27.3 -5.9Q-26.9 -5.1 -26.0 -4.9Q-25.1 -4.7 -24.0 -4.7H-22.6Q-18.1 -4.7 -12.9 -6.9Q-7.7 -9.1 -3.7 -12.1Q0.2 -15.1 2.9 -18.4Q5.5 -21.7 5.5 -24.1Q5.5 -26.4 4.1 -28.3Q2.6 -30.1 0.1 -31.2Q-4.9 -33.3 -12.0 -33.3Q-19.1 -33.3 -29.2 -29.6Q-39.2 -25.9 -43.8 -22.4ZM38.5 -7.1Q42.3 -7.1 42.3 -4.6Q42.3 -3.2 41.6 -2.6Q41.0 -1.9 38.9 1.7Q36.8 5.2 34.3 10.8Q31.8 16.4 31.1 20.4Q30.9 20.9 30.9 21.7Q30.9 24.4 32.4 24.4Q33.9 24.4 35.9 23.0Q37.9 21.7 39.4 20.1Q41.0 18.5 42.5 16.8Q44.0 15.2 44.3 14.9Q44.6 14.7 45.1 14.7Q46.1 14.7 46.3 16.1Q46.5 17.5 46.5 19.0Q46.5 20.5 46.2 21.1Q44.8 23.9 39.9 27.8Q35.1 31.7 31.2 31.7Q27.3 31.7 25.4 29.3Q23.6 26.9 23.6 24.0Q23.6 21.1 24.5 18.9Q20.5 24.2 15.2 27.9Q10.0 31.5 6.7 31.5Q3.3 31.5 1.2 29.5Q-1.4 27.0 -1.4 22.6Q-1.4 18.2 0.5 13.7Q2.5 9.2 5.7 5.6Q9.0 1.9 12.8 -1.2Q20.9 -7.5 27.8 -7.5Q30.4 -7.5 32.1 -6.6Q33.7 -5.7 34.2 -4.4Q35.3 -6.2 36.1 -6.6Q36.9 -7.1 38.5 -7.1ZM32.1 -1.7Q23.7 -1.7 14.8 7.6Q11.6 10.9 8.9 15.5Q6.3 20.2 6.3 21.9Q6.3 23.6 7.3 23.6Q8.6 23.6 14.9 18.2Q21.1 12.8 23.2 10.3Q25.4 7.4 32.1 -1.7ZM58.0 3.4Q69.5 -9.7 77.6 -9.7Q79.6 -9.7 80.9 -8.5Q82.2 -7.3 82.2 -5.4Q82.2 -3.5 79.5 1.0Q76.8 5.4 74.5 8.5Q73.3 10.1 71.7 10.1Q70.2 10.1 69.3 9.0Q68.5 7.8 68.5 6.3Q68.5 2.9 72.1 -1.3L72.0 -1.4Q70.4 -1.2 64.0 5.0Q57.6 11.2 53.2 16.1Q48.7 21.0 43.5 28.0Q42.0 30.1 40.9 30.1Q39.9 30.1 38.1 29.4Q36.4 28.8 36.0 28.5Q35.7 28.2 35.7 27.5Q35.7 26.8 36.1 25.9Q36.5 25.0 37.5 23.4Q38.5 21.7 40.7 18.0Q42.8 14.3 47.3 6.8Q51.8 -0.8 52.7 -2.3Q54.5 -5.5 55.7 -7.0Q57.9 -9.8 63.1 -9.8Q64.3 -9.8 64.3 -8.3Q64.3 -6.0 60.0 0.3Z'  # 148 wide
WORD_Caddie='M-59.4 1.5Q-58.2 1.5 -58.2 3.4Q-58.2 5.3 -59.1 9.9Q-59.7 13.0 -66.1 18.7Q-73.8 25.5 -83.0 28.4Q-88.6 30.2 -93.9 30.2Q-99.2 30.2 -103.6 25.7Q-107.9 21.3 -107.9 15.1Q-107.9 9.0 -105.5 2.4Q-103.0 -4.1 -98.8 -10.1Q-94.7 -16.1 -89.0 -21.6Q-83.3 -27.1 -77.1 -31.2Q-71.0 -35.2 -64.2 -37.6Q-57.5 -40.0 -51.4 -40.0Q-46.7 -40.0 -43.3 -36.6Q-41.5 -34.7 -41.5 -31.9Q-41.5 -29.1 -44.3 -24.8Q-47.0 -20.5 -50.7 -17.0Q-54.5 -13.5 -58.4 -11.1Q-62.4 -8.6 -64.8 -8.6Q-67.2 -8.6 -68.9 -10.1Q-70.6 -11.6 -70.6 -12.8Q-70.6 -13.9 -70.1 -15.4Q-69.6 -16.8 -68.8 -16.8Q-69.0 -16.5 -69.0 -16.3Q-69.0 -15.7 -67.3 -15.7Q-65.6 -15.7 -61.7 -18.7Q-57.7 -21.7 -54.5 -25.4Q-51.3 -29.1 -51.3 -30.9Q-51.3 -32.2 -53.1 -32.2Q-57.6 -32.2 -65.7 -27.9Q-73.8 -23.7 -81.2 -16.9Q-88.5 -10.2 -94.0 -0.9Q-99.4 8.3 -99.4 15.7Q-99.4 18.8 -97.8 20.6Q-96.2 22.5 -92.8 22.5Q-89.4 22.5 -84.7 20.5Q-80.1 18.6 -75.9 15.7Q-71.8 12.9 -68.0 9.9Q-64.3 7.0 -62.1 4.7Q-59.9 2.5 -59.8 2.0Q-59.8 1.5 -59.4 1.5ZM-18.8 -7.1Q-15.1 -7.1 -15.1 -4.6Q-15.1 -3.2 -15.7 -2.6Q-16.4 -1.9 -18.5 1.7Q-20.5 5.2 -23.0 10.8Q-25.6 16.4 -26.3 20.4Q-26.4 20.9 -26.4 21.7Q-26.4 24.4 -25.0 24.4Q-23.5 24.4 -21.5 23.0Q-19.5 21.7 -17.9 20.1Q-16.4 18.5 -14.9 16.8Q-13.4 15.2 -13.1 14.9Q-12.8 14.7 -12.2 14.7Q-11.3 14.7 -11.1 16.1Q-10.9 17.5 -10.9 19.0Q-10.9 20.5 -11.2 21.1Q-12.6 23.9 -17.4 27.8Q-22.2 31.7 -26.2 31.7Q-30.1 31.7 -32.0 29.3Q-33.8 26.9 -33.8 24.0Q-33.8 21.1 -32.8 18.9Q-36.9 24.2 -42.1 27.9Q-47.4 31.5 -50.7 31.5Q-54.0 31.5 -56.1 29.5Q-58.8 27.0 -58.8 22.6Q-58.8 18.2 -56.8 13.7Q-54.9 9.2 -51.6 5.6Q-48.4 1.9 -44.6 -1.2Q-36.5 -7.5 -29.6 -7.5Q-27.0 -7.5 -25.3 -6.6Q-23.7 -5.7 -23.2 -4.4Q-22.0 -6.2 -21.2 -6.6Q-20.4 -7.1 -18.8 -7.1ZM-25.3 -1.7Q-33.7 -1.7 -42.6 7.6Q-45.8 10.9 -48.4 15.5Q-51.1 20.2 -51.1 21.9Q-51.1 23.6 -50.1 23.6Q-48.8 23.6 -42.5 18.2Q-36.3 12.8 -34.2 10.3Q-32.0 7.4 -25.3 -1.7ZM37.3 -23.4Q26.2 -5.4 19.9 7.1Q13.6 19.5 13.6 22.1V22.5Q13.6 24.5 15.1 24.5Q16.6 24.5 18.7 23.1Q20.7 21.7 22.3 20.2Q23.9 18.6 25.4 16.9Q27.0 15.3 27.4 15.0Q27.7 14.7 28.2 14.7Q29.1 14.7 29.3 15.7Q29.6 16.8 29.6 18.6Q29.6 20.5 29.3 21.1Q27.9 23.8 23.0 27.8Q18.2 31.7 13.9 31.7Q6.6 31.7 6.6 25.5Q6.6 21.7 9.5 15.4Q5.6 20.5 1.5 24.1Q-6.1 30.8 -11.7 30.8Q-14.9 30.8 -16.4 28.6Q-17.8 26.4 -17.8 22.3Q-17.8 18.1 -14.6 12.4Q-11.4 6.6 -6.6 2.0Q-1.8 -2.6 4.1 -5.7Q9.9 -8.8 14.9 -8.8Q16.4 -8.8 18.5 -6.9Q19.9 -9.2 23.8 -15.9Q35.7 -36.1 39.6 -40.5Q41.6 -43.2 46.0 -43.2Q46.9 -43.2 47.4 -42.6Q48.0 -42.0 48.0 -41.4Q48.0 -40.8 47.0 -39.2Q46.1 -37.5 42.7 -32.0Q39.2 -26.5 37.3 -23.4ZM15.6 -2.3Q8.5 -0.8 2.5 4.2Q-3.6 9.2 -6.6 14.6Q-9.6 20.1 -9.6 21.7Q-9.6 23.3 -9.0 23.3Q-6.0 23.3 5.5 10.2Q11.3 3.8 15.6 -2.3ZM78.5 -23.4Q67.4 -5.4 61.1 7.1Q54.8 19.5 54.8 22.1V22.5Q54.8 24.5 56.3 24.5Q57.7 24.5 59.8 23.1Q61.9 21.7 63.5 20.2Q65.0 18.6 66.6 16.9Q68.2 15.3 68.5 15.0Q68.9 14.7 69.4 14.7Q70.2 14.7 70.5 15.7Q70.7 16.8 70.7 18.6Q70.7 20.5 70.4 21.1Q69.0 23.8 64.2 27.8Q59.4 31.7 55.1 31.7Q47.8 31.7 47.8 25.5Q47.8 21.7 50.7 15.4Q46.8 20.5 42.7 24.1Q35.0 30.8 29.4 30.8Q26.3 30.8 24.8 28.6Q23.3 26.4 23.3 22.3Q23.3 18.1 26.5 12.4Q29.8 6.6 34.6 2.0Q39.4 -2.6 45.2 -5.7Q51.1 -8.8 56.0 -8.8Q57.6 -8.8 59.7 -6.9Q61.1 -9.2 64.9 -15.9Q76.9 -36.1 80.7 -40.5Q82.8 -43.2 87.1 -43.2Q88.1 -43.2 88.6 -42.6Q89.1 -42.0 89.1 -41.4Q89.1 -40.8 88.2 -39.2Q87.2 -37.5 83.8 -32.0Q80.4 -26.5 78.5 -23.4ZM56.7 -2.3Q49.7 -0.8 43.6 4.2Q37.6 9.2 34.5 14.6Q31.5 20.1 31.5 21.7Q31.5 23.3 32.2 23.3Q35.1 23.3 46.7 10.2Q52.5 3.8 56.7 -2.3ZM98.8 -23.6Q98.8 -20.8 96.2 -18.0Q93.6 -15.2 90.8 -15.2Q88.0 -15.2 88.0 -18.1Q88.0 -21.1 90.4 -23.7Q92.9 -26.4 95.9 -26.4Q97.2 -26.4 98.0 -25.7Q98.8 -24.9 98.8 -23.6ZM90.8 19.0Q90.8 20.5 90.6 21.1Q88.2 26.0 82.9 29.0Q77.7 32.0 73.9 32.0Q70.0 32.0 67.2 29.4Q64.4 26.8 64.4 24.1Q64.4 21.5 67.1 16.3Q69.8 11.2 72.5 6.9Q75.2 2.5 75.2 2.1Q75.2 1.8 74.2 0.7Q73.2 -0.4 73.2 -0.9Q73.2 -1.4 75.2 -3.6Q77.2 -5.7 80.1 -7.9Q83.0 -10.0 84.6 -10.0Q86.1 -10.0 87.3 -8.6Q88.5 -7.3 88.5 -6.1Q88.5 -5.0 76.9 15.0Q76.8 15.3 76.1 16.3Q75.5 17.3 75.1 18.0Q74.7 18.6 74.2 19.6Q73.3 21.5 73.3 22.8Q73.3 24.5 75.5 24.5Q77.8 24.5 80.2 22.9Q82.6 21.4 84.4 19.6Q88.9 14.6 89.6 14.6Q90.8 14.6 90.8 19.0ZM120.8 -6.5Q120.8 -3.3 118.2 -0.9Q115.6 1.6 112.3 1.6Q111.2 1.6 110.9 1.1Q110.5 0.6 110.5 -0.3Q110.5 -1.1 110.7 -1.9Q109.0 -1.3 106.8 -0.1Q104.7 1.1 101.5 3.5Q98.4 5.9 98.4 7.1Q98.4 7.5 99.6 7.5Q100.7 7.5 103.1 6.7Q105.5 5.9 106.4 5.9Q107.4 5.9 107.7 6.0Q108.3 6.3 109.1 7.5Q109.8 8.6 109.8 9.3Q109.8 9.9 108.5 11.0Q107.3 12.1 105.6 12.6Q104.0 13.2 103.5 13.5Q93.2 19.3 93.2 21.4Q93.2 25.2 99.7 25.2Q103.8 25.2 108.0 22.6Q111.6 20.3 114.5 18.0Q117.3 15.7 118.1 15.2Q118.8 14.6 119.2 14.6Q120.5 14.6 120.5 17.5Q120.5 20.3 120.1 21.2Q119.8 22.1 118.2 23.4Q107.7 31.9 98.4 31.9Q93.4 31.9 90.5 30.5Q85.0 28.0 85.0 22.9Q85.0 16.2 94.3 12.7Q92.5 11.9 91.9 10.6Q91.4 9.3 91.4 6.4Q91.4 3.6 94.0 0.4Q96.7 -2.8 100.6 -4.9Q109.2 -9.5 115.9 -9.5Q117.5 -9.5 119.2 -8.7Q120.8 -7.9 120.8 -6.5Z'  # 232 wide

four(){ # x y rot sx : raised hand, four fingers
 local up="M-34 -86 L-54 -168 M-11 -90 L-18 -186 M13 -90 L20 -184 M35 -86 L56 -162"
 echo "<g transform=\"translate($1 $2) rotate($3) scale($4 1) scale(1.18)\"><path d=\"$up\" fill=\"none\" stroke-width=\"46\"/><path d=\"M-42 -2 C-60 -40 -62 -84 -50 -106 H50 C62 -84 62 -40 42 -2Z\" stroke-width=\"13\"/><path d=\"$up\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"22\"/><path d=\"M-34 -108 L-32 -78 M-11 -108 V-78 M13 -108 V-78 M35 -108 L32 -78\" stroke=\"$PAPER\" stroke-width=\"22\" stroke-linecap=\"butt\"/><path d=\"M42 -34 Q14 -58 -18 -44\" fill=\"none\" stroke-width=\"46\"/><path d=\"M42 -34 Q14 -58 -18 -44\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"22\"/><path d=\"M-42 26 C-56 16 -54 -10 -36 -12 C-12 -4 14 -6 34 -14 C54 -14 54 12 40 22 C14 14 -14 16 -42 26Z\" stroke-width=\"13\"/></g>"; }
grip(){ echo "<path d=\"M-17 $1 Q0 $(($1-14)) 17 $1 L12 $2 Q0 $(($2+8)) -12 $2Z\" fill=\"$INK\" stroke-width=\"12\"/><path d=\"M-8 $(($1+22)) L10 $(($1+30)) M-8 $(($1+46)) L9 $(($1+54))\" stroke=\"$PAPER\" stroke-width=\"7\"/>"; }
shaft(){ echo "<path d=\"$1\" fill=\"none\" stroke-width=\"32\"/><path d=\"$1\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"9\"/>"; }

# ---- Par ----
P1='M352 156 C470 146 560 146 640 156 C772 172 848 262 844 392 C840 528 744 616 610 620 C580 621 556 622 536 622 C524 622 518 630 519 644 C522 710 526 770 534 818 C538 846 526 856 500 858 C440 864 390 864 338 858 C314 855 304 844 304 818 C312 620 312 400 304 204 C303 172 318 158 352 156Z M534 356 C520 356 514 364 514 380 C516 410 516 430 514 452 C514 466 522 474 536 474 C566 476 590 474 610 470 C646 462 660 440 658 412 C654 380 630 360 600 357 C576 355 556 355 534 356Z'
SHIRT='M298 716 C340 752 390 766 440 766 C480 766 512 756 538 736 C600 752 648 794 650 852 C650 930 572 974 450 974 C328 974 252 930 252 852 C252 796 270 750 298 716Z'
tunic(){ # the month's garment, fitted to the stem of the P
 [ -z "$RAIL" ] && return; echo "<g id=\"outfit\"><clipPath id=\"cloth\"><path d=\"$SHIRT\"/></clipPath><g clip-path=\"url(#cloth)\"><g transform=\"translate(446 766) scale(.76 .74)\">$(fill "$MAIN")$(${RAIL}_$MONTH)</g></g><path d=\"$SHIRT\" fill=\"none\"/></g>"; }
lid(){ # the month's hat, brim to the right
 case $CAP in
 snap) hat snap 552 176 1.5 -1 -3;; flat) hat flat 574 184 1.24 -1 -2;; beanie) hat beanie 566 192 1.5 -1 -2;;
 rain) hat rain 566 190 1.42 -1 0;; straw) hat straw 566 190 1.3 -1 0;; santa) hat santa 566 190 1.5 -1 0;;
 witch) echo "<g transform=\"translate(1130 0) scale(-1 1)\">"; NEW=witch swap 566 198 1.32 0; echo "</g>";; esac
 [ -n "$SCRIPTC" ] && case $CAP in snap) word Par ${WX:-566} 76 -5 1.5 1.35 "$SCRIPTC";; flat) word Par 640 96 4 1.2 1.1 "$SCRIPTC";; esac; }
par(){ local shape=$P1; if [ "$CAP" = witch ]; then # tuck the top corner under the brim
 shape=${shape/M352 156 C470 146 560 146 640 156/M420 236 C470 190 560 160 640 156}; shape=${shape/304 204 C303 172 318 158 352 156Z/306 262 C330 250 380 244 420 236Z}; fi
 core "$shape" "$PAPER"
 if [ $1 = full ]; then leg 372 850 1225 -1; leg 512 850 1225 1; shoe 372 1225 -1; shoe 512 1225 1
 arm "M760 560 Q776 780 896 846"; if [ -n "$RAIL" ]; then arm "M330 790 Q214 800 180 650"; else arm "M330 660 Q230 720 176 640"; fi; fi; body ""; tunic
 if [ $1 = full ]; then
 echo "<g transform=\"translate(1142 0) scale(-1 1)\"><g id=\"wedge\" transform=\"translate(-60 60) rotate(9 196 1160)\"><path d=\"M186 760 H206 L204 1062 H188Z\" stroke-width=\"13\"/><path d=\"M176 660 Q196 644 216 660 L210 890 Q196 898 182 890Z\" fill=\"$ACC\" stroke-width=\"13\"/><path d=\"M178 682 L212 700 M182 834 L208 850 M183 858 L207 874\" stroke-width=\"8\"/><path d=\"M184 1034 H208 L218 1064 L282 1068 Q318 1078 312 1122 Q306 1164 266 1166 L186 1156 Q168 1150 172 1122Z\" stroke-width=\"13\"/><path d=\"M214 1088 L290 1096 M208 1108 L292 1118 M206 1128 L282 1138\" stroke-width=\"7\"/></g></g>"
 fist 976 848 -9 -1; count 168 624 -10 -1 2; fi
 echo "<path d=\"M534 356 C520 356 514 364 514 380 C516 410 516 430 514 452 C514 466 522 474 536 474 C566 476 590 474 610 470 C646 462 660 440 658 412 C654 380 630 360 600 357 C576 355 556 355 534 356Z\" fill=\"$INK\"/>"; eyes 580 $EY 1
 lid; echo "</g>"; }
wear_par(){ # season
 MONTH=$1 LIFT=0 SHADES= HATDECO= ALT2= H5= WX= NEW= EY=278; clearv; season_$1; CAP=snap; SCRIPTC=$HATACC; RAIL=a
 case $1 in
 00) RAIL=; HATACC=$PAPER SCRIPTC=$PAPER;;
 01) CAP=beanie LIFT=84;;
 02) RAIL=b HATDECO="$(at x "56,-70,.66,10" "$(heart "$ACC" 9)")" WX=606;;
 03) CAP=flat SCRIPTC= HATDECO="$(at x "60,-66,1.3,8" "$(shamrock "$ACC")")";;
 04) RAIL=b;;
 05) CAP=flat;;
 06) RAIL=b HATACC=$MAIN SCRIPTC=$MAIN;;
 07) CAP=rain;;
 08) CAP=straw HAT=#ffebaa BRIM=#c98f2e EY=296;;
 09) RAIL=b CAP=flat SCRIPTC= SLEEVE=$ALT HATDECO="$(at x "60,-66,1.1,-6" "$(crest "$ACC")")";;
 10) CAP=witch LIFT=74 EY=290;;
 11) WX=590 SCRIPTC= HATDECO="$(plaid "$ALT" "$ACC" 18)$(at x "0,-74,1.15,0" "$(leaf "$CREAM")")";;
 12) RAIL=b CAP=santa LIFT=60 SLEEVE=$ALT;;
 esac; }

# ---- Quadruple Bogey ----
OST='M566 470 C720 430 860 520 862 670 C862 800 760 880 580 880 C400 880 290 800 296 680 C300 590 380 570 420 520 C446 484 446 420 444 330 C444 250 620 250 620 330 C620 400 540 440 566 470Z'
quad(){ core "$OST" "$INK"
 if [ $1 = full ]; then
 echo "<g id=\"tail\">"; feather 810 760 -70 210 90 "$PAPER"; feather 820 700 -96 250 96 "$ACC"; feather 810 640 -122 240 92 "$PAPER"; feather 790 590 -146 200 84 "$ACC"; echo "</g>"
 legs 510 660; arm "M350 700 Q230 740 178 812"; arm "M800 640 Q950 640 990 540"; fi
 if [ -z "$RAIL" ]; then body "<path d=\"M400 240 H680 V470 Q600 560 520 540 Q440 560 400 470Z\"/><path d=\"M400 520 Q450 566 500 536 Q560 590 620 536 Q680 560 700 480\" fill=\"none\"/><path d=\"M390 660 q25 27 50 0 q25 27 50 0 q25 27 50 0 M440 724 q25 27 50 0 q25 27 50 0 M400 786 q25 27 50 0 q25 27 50 0 M650 620 q25 27 50 0 q25 27 50 0 M680 690 q25 27 50 0 q25 27 50 0\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"11\"/>"
 plaster 600 720 14; plaster 370 720 -12; plaster 740 790 20
 else body "<path d=\"M400 240 H680 V500 Q600 560 520 560 Q440 560 380 520Z\"/>"; dress_quad
 if [ $1 = full ]; then plaster 262 736 -16; plaster 930 612 22; else plaster 356 660 -14; plaster 800 640 20; fi; fi
 plaster 534 476 -10
 # paper bag with eye holes, beak poking out
 echo "<g id=\"bag\"><path d=\"M340 60 L372 36 L404 58 L440 34 L476 56 L512 32 L550 54 L588 32 L626 54 L664 34 L700 58 L732 380 Q540 420 320 384Z\" fill=\"$BAG\"/>$BAGDECO<path d=\"M640 48 L664 390 L732 380 L700 58 L664 34Z\" fill=\"$INK\" stroke-width=\"12\"/><path d=\"M366 90 L352 352 M380 366 L420 330$CREASE\" fill=\"none\" stroke-width=\"8\"/></g>"
 if [ -n "$SHADES" ]; then eyes 484 204 -1; else echo "<path d=\"M416 160 C430 140 462 142 476 160 C486 200 484 250 462 268 C440 276 414 262 410 232 C408 206 408 182 416 160Z M512 166 C526 148 558 150 572 168 C582 208 580 258 558 276 C536 284 510 270 506 240 C504 214 504 190 512 166Z\" fill=\"$INK\"/>";  eyes 492 210 -1; MAIN=$BAG lids 492 210 -10 12; fi
 echo "<path d=\"M480 284 C420 270 320 280 254 316 C240 332 262 344 288 346 C360 356 430 356 484 340 C502 326 500 294 480 284Z\" fill=\"$ACC\"/><path d=\"M262 326 Q380 322 484 312\" fill=\"none\" stroke-width=\"9\"/>"
 word Quad 488 106 0 .95 .8 "$BAGT"; topper
 if [ $1 = full ]; then echo "<g transform=\"translate(166 846) rotate(4)\">"; shaft "M0 40 L-4 130 L-44 180 L12 230 L0 320"; grip -130 60; echo "<path d=\"M-12 280 H12 L22 320 L92 296 Q116 294 114 320 L108 362 Q102 384 76 384 L-6 378 Q-26 372 -22 346Z\" stroke-width=\"13\"/><path d=\"M26 340 L94 322 M20 358 L90 346\" stroke-width=\"7\"/></g>"
 fist 166 846 4 1; four 1000 520 8 1; fi; echo "</g>"; }
dress_quad(){ echo "<g id=\"outfit\" clip-path=\"url(#coat)\"><g transform=\"translate(566 604) scale(1.04 .94)\"><clipPath id=\"cloth\"><path d=\"$NECK L420 420 H-420Z\"/></clipPath><g clip-path=\"url(#cloth)\">$(fill "$MAIN")$(${RAIL}_$MONTH)</g><path d=\"$NECK\" fill=\"none\"/></g></g><use xlink:href=\"#num\" fill=\"none\"/>"; }
buckle(){ # tall buckled hat: crown band
 echo "<g id=\"hat\" transform=\"translate(510 38) rotate(-2) scale(1 .92)\"><path d=\"M-118 0 L-96 -164 Q0 -184 96 -164 L118 0Z\" fill=\"$1\"/><path d=\"M-116 -14 L-110 -62 Q0 -76 110 -62 L116 -14Z\" fill=\"$2\" stroke-width=\"12\"/><rect x=\"-36\" y=\"-78\" width=\"72\" height=\"64\" rx=\"8\" fill=\"#f6bc40\" stroke-width=\"12\"/><rect x=\"-14\" y=\"-58\" width=\"28\" height=\"24\" fill=\"$2\" stroke-width=\"8\"/><path d=\"M-206 -8 Q0 -34 206 -8 C226 0 222 26 200 26 Q0 4 -200 26 C-222 26 -226 0 -206 -8Z\" fill=\"$1\"/></g>"; }
topper(){ # what sits on the bag
 case $MONTH in
 01) hat beanie 506 46 .86 1 0;; 03) buckle "$MAIN" "$INK";; 07) hat rain 508 34 .92 1 -3;; 11) buckle "$INK" "$MAIN";; 12) hat santa 508 48 .94 1 0;;
 10) echo "<path d=\"M470 44 C476 0 460 -30 436 -48 L488 -66 C510 -36 514 4 520 42Z\" fill=\"$ALT2\"/><path d=\"M520 6 C560 -40 604 -20 590 14 C566 26 540 24 520 6Z\" fill=\"$ALT2\" stroke-width=\"12\"/>";; esac; }
bagart(){ echo "<clipPath id=\"bagface\"><path d=\"M340 60 L372 36 L404 58 L440 34 L476 56 L512 32 L550 54 L588 32 L626 54 L664 34 L700 58 L732 380 Q540 420 320 384Z\"/></clipPath><g clip-path=\"url(#bagface)\">$1</g><path d=\"M340 60 L372 36 L404 58 L440 34 L476 56 L512 32 L550 54 L588 32 L626 54 L664 34 L700 58 L732 380 Q540 420 320 384Z\" fill=\"none\"/>"; }
wear_quad(){ # season
 MONTH=$1 LIFT=0 SHADES= HATDECO= ALT2= H5= NEW= WHO=quad; clearv; season_$1; RAIL=a BAG=$PAPER BAGT=$ACC BAGDECO= CREASE=
 local corner="616,338,.95,8 616,116,.7,-8"
 case $1 in
 00) RAIL= CREASE=" M560 370 L600 340";;
 01) RAIL=b LIFT=120 BAG=$ACC BAGT=$MAIN BAGDECO=$(bagart "$(at x "616,330,1 366,372,.6 626,126,.6" "$(flake "$PAPER")")");;
 02) BAG=$ALT BAGT=$PAPER BAGDECO=$(bagart "$(at x "$corner 540,366,.6,-10 370,120,.6,-12" "$(heart "$ACC")")");;
 03) RAIL=b LIFT=120 BAG=$CREAM BAGT=$MAIN BAGDECO=$(bagart "$(at x "$corner 540,364,.55 366,130,.55" "$(shamrock "$MAIN")")");;
 04) BAG=$ALT BAGT=$ACC BAGDECO=$(bagart "$(at x "614,332,1.25" "$(pinflag "$ACC")")<path d=\"M300 372 Q540 404 740 366\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"14\"/>");;
 05) RAIL=b BAG=$ACC BAGT=$MAIN BAGDECO=$(bagart "$(at x "614,326,1.1" "$(crest "$PAPER")")<path d=\"M300 374 Q540 406 740 368\" fill=\"none\" stroke=\"$MAIN\" stroke-width=\"16\"/>");;
 06) BAGT=$PAPER BAGDECO=$(bagart "<path d=\"M300 10 H760 V146 H300Z\" fill=\"$MAIN\" stroke-width=\"11\"/>$(at x "616,114,.8 616,70,.45 372,120,.6" "$(star "$PAPER")")<path d=\"M300 298 Q540 326 760 292 M300 338 Q540 366 760 332 M300 378 Q540 406 760 372\" fill=\"none\" stroke=\"$ALT\" stroke-width=\"20\"/>");;
 07) RAIL=b LIFT=80 SLEEVE=$ACC BAG=#69cbd1 BAGT=$INK BAGDECO=$(bagart "<path d=\"M618 300 l-10 28 M590 336 l-10 28 M632 350 l-8 22 M368 200 l-10 28 M544 354 l-8 22\" stroke=\"$PAPER\" stroke-width=\"11\"/>");;
 08) RAIL=b SLEEVE=$PAPER BAG=#ffebaa BAGDECO=$(bagart "$(at x "616,320,1.1 368,130,.7 548,368,.7" "$(flower "$ACC" "#ffd349")")$(at x "620,116,.75 390,372,.6" "$(flower "$MAIN" "#ffd349")")");;
 09) BAG=$ACC BAGT=$MAIN BAGDECO=$(bagart "<path d=\"M520 420 L760 230 M580 440 L780 280\" stroke=\"$MAIN\" stroke-width=\"26\"/><path d=\"M550 430 L770 255\" stroke=\"$CREAM\" stroke-width=\"8\"/>$(at x "618,122,.75" "$(crest "$PAPER")")");;
 10) RAIL=b LIFT=70 BAG=$ACC BAGT=$INK BAGDECO=$(bagart "<path d=\"M392 40 C352 140 350 280 376 400 M604 40 C648 150 650 290 632 400\" fill=\"none\" stroke=\"#c25a16\" stroke-width=\"9\"/><path d=\"M398 346 L432 366 L452 350 L486 372 L510 344 L540 362 L562 330 L610 316 C600 372 540 398 480 396 C440 392 410 376 398 346Z\" fill=\"$INK\" stroke=\"none\"/>");;
 11) RAIL=b LIFT=120 BAG=$ACC BAGT=$MAIN BAGDECO=$(bagart "$(at x "614,330,1.1,14 616,126,.7,-14" "$(leaf "$ALT")")$(at x "372,130,.6,-10 546,366,.55,20" "$(leaf "$PAPER")")");;
 12) LIFT=120 BAG=$PAPER BAGT=$ACC BAGDECO=$(bagart "<path d=\"M300 364 Q540 396 760 358\" fill=\"none\" stroke=\"$MAIN\" stroke-width=\"26\"/>$(at x "612,310,1.3" "$(holly)")");;
 esac; }

# ---- Caddie ----
HOUND='M566 150 C700 150 776 232 778 360 C780 430 800 470 818 520 C858 640 820 770 716 828 C618 876 470 872 384 802 C300 732 294 604 342 506 C366 456 360 430 358 366 C356 234 440 150 566 150Z'
bucket(){ # x y scale rot
 echo "<g id=\"hat\" transform=\"translate($1 $2) rotate($4) scale($3)\" stroke-width=\"12\"><path d=\"M-158 0 C-160 -84 -146 -140 -96 -156 Q0 -176 96 -156 C146 -140 162 -84 162 0Z\" fill=\"$HAT\"/><clipPath id=\"hatclip\"><path d=\"M-158 0 C-160 -84 -146 -140 -96 -156 Q0 -176 96 -156 C146 -140 162 -84 162 0Z\"/></clipPath><g clip-path=\"url(#hatclip)\">$HATDECO</g><path d=\"M-158 0 C-160 -84 -146 -140 -96 -156 Q0 -176 96 -156 C146 -140 162 -84 162 0Z\" fill=\"none\"/><path d=\"M-160 -26 Q0 -66 162 -24 C190 0 222 34 238 62 C240 78 226 84 210 78 Q0 10 -206 80 C-222 84 -236 76 -232 62 C-216 32 -190 0 -160 -26Z\" fill=\"$BRIM\"/><path d=\"M-184 28 Q0 -34 188 28 M-204 52 Q0 -14 208 52\" fill=\"none\" stroke=\"$HATACC\" stroke-width=\"6\"/></g>"; }
golfbag(){ # x y rot : on the caddie's back
 echo "<g id=\"bag\" transform=\"translate($1 $2) rotate($3)\">"
 shaft "M-50 20 L-66 -120"; shaft "M14 20 L22 -150"
 echo "<path d=\"M-92 -90 C-134 -120 -142 -190 -100 -214 C-60 -232 -22 -200 -28 -154 C-30 -126 -36 -106 -42 -90Z\" fill=\"$BAGT\" stroke-width=\"13\"/><path d=\"M-117 -166 Q-80 -184 -37 -166\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"12\" stroke-linecap=\"butt\"/><path d=\"M-90 -88 Q-66 -98 -44 -88 L-46 -66 H-88Z\" stroke-width=\"11\"/>"
 echo "<path d=\"M6 -140 L8 -174 L62 -214 Q82 -222 84 -198 L80 -158 Q76 -140 56 -138Z\" stroke-width=\"13\"/><path d=\"M30 -172 L66 -196 M34 -156 L68 -176\" stroke-width=\"7\"/>"
 echo "<path d=\"M-98 20 L-80 566 Q-78 598 -46 600 H46 Q78 598 80 566 L98 20Z\" fill=\"$BAGC\"/><path d=\"M-82 486 L-80 566 Q-78 598 -46 600 H46 Q78 598 80 566 L82 486Z\" fill=\"$INK\" stroke-width=\"10\"/><path d=\"M-110 0 Q0 -26 110 0 L104 58 Q0 80 -104 58Z\" fill=\"$BAGT\" stroke-width=\"15\"/></g>"; }
strap(){ echo "<path d=\"$1\" fill=\"none\" stroke-width=\"74\" stroke-linecap=\"butt\"/><path d=\"$1\" fill=\"none\" stroke=\"$STRAPC\" stroke-width=\"44\" stroke-linecap=\"butt\"/>$(stitch "${2:-$1}")"; }
stitch(){ echo "<path d=\"$1\" fill=\"none\" stroke=\"$STITCH\" stroke-width=\"7\" stroke-dasharray=\"18 20\"/>"; }
clasp(){ echo "<g transform=\"translate($1 $2) rotate($3)\"><rect x=\"-22\" y=\"-42\" width=\"44\" height=\"84\" rx=\"12\" stroke-width=\"14\"/><path d=\"M0 -17 V17\" stroke-width=\"11\"/></g>"; }
bagR(){ echo "<g transform=\"translate($1 $2) scale(-1 1)\">$(golfbag 0 0 -7)</g>"; }
sash(){ echo "<g clip-path=\"url(#coat)\">$(strap "$1")</g><use xlink:href=\"#num\" fill=\"none\"/>"; }
trouser(){ echo "<g transform=\"translate($1 0) scale($2 1)\"><path d=\"M-56 830 H56 L58 1040 Q2 1062 -58 1042Z\"/><path d=\"M-56 1010 Q2 1030 57 1008\" fill=\"none\" stroke-width=\"9\"/><path d=\"M22 900 Q28 940 24 984\" fill=\"none\" stroke-width=\"8\"/></g>"; }
suitup(){ # the month's costume, neckline to belly
 local cut="M280 540 Q560 710 870 540"
 echo "<g id=\"outfit\"><clipPath id=\"cloth\"><path d=\"$cut V900 H280Z\"/></clipPath><g clip-path=\"url(#coat)\"><g clip-path=\"url(#cloth)\">"
 case $RAIL in
 bib) bib;; pumpkin) pumpkinsuit;;
 suit) echo "<path d=\"M280 540 H870 V900 H280Z\" fill=\"$PAPER\" stroke=\"none\"/><path d=\"M500 640 Q524 760 506 900\" fill=\"none\" stroke-width=\"11\"/><path d=\"M330 806 Q560 856 800 800\" fill=\"none\" stroke-width=\"9\"/><path d=\"M539 706 h.1 M541 764 h.1\" stroke=\"$MAIN\" stroke-width=\"20\"/>";;
 *) echo "<g transform=\"translate(520 636) scale(1 .82)\">$(fill "$MAIN")$(${RAIL}_$MONTH)</g>";; esac
 [ $RAIL = suit ] && badges
 echo "$(strap "M806 500 Q664 730 900 836")</g><path d=\"$cut\" fill=\"none\"/></g><use xlink:href=\"#num\" fill=\"none\"/>"
 case $RAIL in
 suit) echo "<path d=\"M366 562 L348 616 L434 680 L506 634Z\"/><path d=\"M640 590 L692 634 L590 690 L506 634Z\"/>";;
 pumpkin) echo "<g clip-path=\"url(#coat)\"><path clip-path=\"url(#cloth)\" d=\"M322 540 L352 634 L404 600 L436 676 L496 622 L548 690 L600 624 L668 668 L694 596 L772 618 L806 540 Z\" fill=\"$ALT2\" stroke-width=\"13\"/><path d=\"$cut\" fill=\"none\"/></g>";; esac; echo "</g>"; }
badges(){ echo "<g transform=\"translate(398 738) rotate(6)\"><rect x=\"-34\" y=\"-40\" width=\"68\" height=\"80\" rx=\"9\" fill=\"$MAIN\" stroke-width=\"11\"/><path d=\"M-12 -12 L4 -22 V22 M-12 22 H18\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"11\"/></g><g transform=\"translate(626 742) rotate(-6)\"><circle r=\"34\" fill=\"$ACC\" stroke-width=\"11\"/><path d=\"M-8 18 V-18 L14 -8 L-8 2\" fill=\"$INK\" stroke-width=\"7\"/></g>"; }
bib(){ # tournament bib over a plain shirt
 local b="M392 500 Q386 700 372 836 Q540 880 706 836 Q690 700 690 500Z"
 echo "<path d=\"M280 520 H870 V900 H280Z\" fill=\"$SLEEVE\" stroke=\"none\"/><clipPath id=\"tabard\"><path d=\"$b\"/></clipPath><path d=\"$b\" fill=\"$BIBC\"/><g clip-path=\"url(#tabard)\">$BIBDECO</g><path d=\"$b\" fill=\"none\"/>"
 word Caddie 540 ${BIBY:-738} -2 1.12 1.12 "$BIBT"; }
pumpkinsuit(){ echo "<path d=\"M280 520 H870 V900 H280Z\" fill=\"$ACC\" stroke=\"none\"/><path d=\"M400 560 Q340 720 430 900 M690 560 Q760 720 660 900 M545 600 V900\" fill=\"none\" stroke=\"$BRIM\" stroke-width=\"11\"/><path d=\"M420 748 L458 694 L488 748Z M584 748 L614 694 L654 748Z M400 778 L444 790 L462 772 L494 796 L520 776 L552 798 L580 776 L610 792 L630 772 L676 778 C650 836 600 850 536 850 C470 850 424 834 400 778Z\" fill=\"$INK\" stroke=\"none\"/>"; }
topit(){ # the month's hat
 case $CAP in
 bucket) bucket 566 184 1.16 2; [ -n "$WC" ] && word Caddie 570 70 2 1.08 1.08 "$WC";;
 snap) hat snap 590 196 1.36 1 3; word Caddie 548 88 7 1.16 1.2 "$HATACC";;
 beanie) hat beanie 566 206 1.3 1 2;; flat) hat flat 570 204 1.1 1 1;; rain) hat rain 566 204 1.5 1 0;; straw) hat straw 562 196 1.24 1 0;; pumpkin) hat pumpkin 566 206 1.24 1 2;;
 antlers) NEW=antlers swap 562 180 1.14 0;; esac; }
wear_caddie(){ # season
 MONTH=$1 LIFT=0 SHADES= HATDECO= ALT2= NEW= BIBY=; clearv; season_$1; local deco=$HATDECO; HATDECO=
 CAP=bucket WC=$HATACC RAIL=a BAGC=$ALT BAGT=$MAIN STRAPC=$CREAM STITCH=$INK PATCH=$ACC TONGUE=#ea7566 NOSE=$INK
 case $1 in
 00) RAIL= BAGC=$PAPER BAGT=$ACC STRAPC=$ACC STITCH=$PAPER TONGUE=$ACC;;
 01) RAIL=b CAP=beanie HATDECO=$deco LIFT=34 PATCH=$ALT;;
 02) PATCH=$ALT WC=$ACC;;
 03) RAIL=b CAP=flat HATDECO=$deco SLEEVE=$CREAM BAGC=$ACC;;
 04) RAIL=suit CAP=snap SLEEVE=$PAPER BAGC=$PAPER STRAPC=$ACC;;
 05) RAIL=bib HATACC=$INK WC=$ACC BAGC=$ACC BIBC=$PAPER BIBT=$MAIN BIBDECO="<path d=\"M300 800 Q540 842 780 796\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"26\"/>";;
 06) RAIL=bib BRIM=$ALT HATACC=$PAPER WC=$MAIN BAGC=$PAPER BAGT=$ALT BIBC=$PAPER BIBT=$PAPER BIBY=724 BIBDECO="<path d=\"M300 500 H800 V764 Q540 800 300 768Z\" fill=\"$MAIN\" stroke-width=\"11\"/><path d=\"M300 806 Q540 842 780 802 M300 846 Q540 884 780 842\" fill=\"none\" stroke=\"$ALT\" stroke-width=\"17\"/>" SLEEVE=$ALT;;
 07) RAIL=b CAP=rain SLEEVE=$ACC BAGC=#69cbd1 STRAPC=$PAPER;;
 08) CAP=straw HAT=#ffebaa BRIM=#c98f2e BAGC=$ACC STRAPC=$PAPER;;
 09) RAIL=bib CAP=flat HATDECO=$deco SLEEVE=$ALT BAGC=$ACC BIBC=$MAIN BIBT=$ACC BIBDECO="<path d=\"M300 800 Q540 842 780 796\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"16\"/>";;
 10) RAIL=pumpkin CAP=pumpkin LIFT=10 SLEEVE=$ACC BAGC=$MAIN BAGT=$ACC STRAPC=$MAIN STITCH=$ACC;;
 11) WC= HATDECO="$(plaid "$ALT" "$ACC" 18)$(at x "0,-88,1.3,-6" "$(leaf "$CREAM")")" BAGC=$ACC;;
 12) CAP=antlers BAGC=$PAPER BAGT=$ACC PATCH=#c98f4a NOSE=$ACC;;
 esac; }
caddie(){ core "$HOUND" "$PAPER"
 if [ $1 = full ]; then
 local t="M760 830 C900 940 1110 960 1160 860 C1180 816 1176 770 1160 726"
 echo "<g id=\"tail\"><path d=\"$t\" fill=\"none\" stroke-width=\"84\"/><path d=\"$t\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"52\"/><path d=\"M1173 788 Q1171 754 1160 726\" fill=\"none\" stroke=\"$PATCH\" stroke-width=\"52\"/><path d=\"M1098 716 Q1100 686 1120 666 M1222 706 Q1238 732 1234 764\" fill=\"none\" stroke-width=\"12\"/></g>"
 bagR 946 410; strap "M946 588 Q850 574 700 580"; clasp 950 588 6
 if [ "$RAIL" = suit ]; then shoe 510 1225 -1; shoe 660 1225 1; trouser 510 -1; trouser 660 1; else legs 510 660; fi; arm "M780 700 Q850 860 934 812"; arm "M360 690 Q230 730 146 776"
 else bagR 900 470; fi
 body "<path d=\"M586 150 V300 L558 332 C600 398 716 366 730 280 C736 240 728 190 712 150Z\" fill=\"$PATCH\"/>"
 if [ -n "$RAIL" ]; then suitup; else [ $1 = full ] && sash "M880 606 Q620 700 250 900"
 echo "<g id=\"collar\"><g clip-path=\"url(#coat)\"><path d=\"M290 540 Q560 700 860 540\" fill=\"none\" stroke-width=\"66\"/><path d=\"M290 540 Q560 700 860 540\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"36\"/></g><use xlink:href=\"#num\" fill=\"none\"/><circle cx=\"520\" cy=\"664\" r=\"30\" stroke-width=\"13\"/><path d=\"M512 678 V652 L532 660 L512 668\" fill=\"$ACC\" stroke-width=\"6\"/></g>"; fi
 # open smile and tongue
 echo "<g id=\"muzzle\"><path d=\"M376 470 C372 560 410 610 480 610 C550 610 588 560 584 470Z\"/><path d=\"M396 480 C396 548 430 586 480 586 C530 586 564 548 564 480Z\" fill=\"$INK\" stroke=\"none\"/><path d=\"M424 552 C440 520 520 520 536 552 C522 576 504 586 480 586 C456 586 438 576 424 552Z\" fill=\"$TONGUE\" stroke=\"none\"/><path d=\"M480 540 V566\" stroke-width=\"8\"/><path d=\"M480 404 C552 378 636 406 634 458 C630 516 530 526 480 488 C430 526 330 516 326 458 C324 406 408 378 480 404Z\"/><path d=\"M426 394 C444 364 516 364 534 394 C540 428 504 444 480 448 C456 444 420 428 426 394Z\" fill=\"$NOSE\" stroke-width=\"9\"/><path d=\"M454 392 Q470 380 488 386\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"8\"/><path d=\"M374 454 h.1 M396 474 h.1 M564 474 h.1 M586 454 h.1\" stroke-width=\"11\"/></g>"
 echo "<g id=\"ears\"><path d=\"M372 196 C312 214 262 300 236 392 C216 468 226 540 270 546 C318 550 346 480 358 410 C366 350 372 280 390 232Z\" fill=\"$INK\"/><path d=\"M322 268 C290 312 268 362 256 412 C246 460 250 502 268 514\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"9\"/><path d=\"M764 206 C826 222 878 306 904 398 C924 474 914 548 870 554 C822 558 792 488 780 418 C772 358 764 288 744 240Z\" fill=\"$INK\"/><path d=\"M818 276 C850 320 872 370 884 420 C894 468 890 510 872 522\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"9\"/></g>"
 eyes 506 292 -1; topit
 if [ $1 = full ]; then # bunker rake
 echo "<g id=\"rake\"><path d=\"M120 420 V1160\" fill=\"none\" stroke-width=\"36\"/><path d=\"M120 420 V1160\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"11\"/><path d=\"M6 1180 V1220 M52 1180 V1220 M98 1180 V1220 M142 1180 V1220 M188 1180 V1220 M234 1180 V1220\" stroke-width=\"17\"/><path d=\"M-12 1152 Q-12 1144 -4 1144 H244 Q252 1144 252 1152 V1180 Q252 1188 244 1188 H-4 Q-12 1188 -12 1180Z\" fill=\"$ACC\" stroke-width=\"14\"/></g>"; fist 120 776 0 1; openhand 926 824 -154 1; fi
 echo "</g>"; }
draw(){ # function file title x-centre width portrait-x portrait-y portrait-size season
 wear_$1 $9; mkdir -p $OUT/$DIR; local n= y=$(($7-LIFT)) s="xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\""; [ $9 = 00 ] || n=" / $NAME"
 echo "<svg $s viewBox=\"0 0 $5 1200\" width=\"$5\" height=\"1200\"><title>$3$n</title><g transform=\"translate($(awk "BEGIN{print $5/2-$4*.85}") 135) scale(.85)\">$($1 full)</g></svg>" > $OUT/$DIR/$2-figure.svg
 echo "<svg $s viewBox=\"$6 $y $8 $8\" width=\"1024\" height=\"1024\"><title>${3%%,*} portrait$n</title><rect x=\"$6\" y=\"$y\" width=\"$8\" height=\"$8\" fill=\"$BG\"/>$($1 bust)</svg>" > $OUT/$DIR/$2-portrait.svg; }
season(){ local v="66 -74 1000"; [ $1 = 00 ] && v="100 -90 920"; draw par par "Par" 560 1120 $v $1; draw quad quadruple-bogey "Quadruple Bogey, four over" 585 1200 90 -50 880 $1
 draw caddie caddie "Caddie" 618 1200 180 -82 884 $1; }
for s in ${@:-$SEASONS}; do season $s & done; wait
