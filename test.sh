#!/usr/bin/env bash
# Eduflow end-to-end test: register -> login -> list courses -> enroll ->
# complete all lessons -> check notifications. Prints colored PASS/FAIL per step.

set -uo pipefail

BASE_URL="${BASE_URL:-http://localhost}"
TMP_DIR=$(mktemp -d)
trap 'rm -rf "$TMP_DIR"' EXIT

TIMESTAMP=$(date +%s)
TEST_EMAIL="e2e_${TIMESTAMP}@eduflow.test"
TEST_PASSWORD="TestPassword123!"
TEST_NAME="E2E Tester"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
BOLD='\033[1m'
NC='\033[0m'

PASS_COUNT=0
FAIL_COUNT=0

pass() {
  echo -e "  ${GREEN}[PASS]${NC} $1"
  PASS_COUNT=$((PASS_COUNT + 1))
}

fail() {
  echo -e "  ${RED}[FAIL]${NC} $1"
  FAIL_COUNT=$((FAIL_COUNT + 1))
}

step() {
  echo -e "${BLUE}${BOLD}==> $1${NC}"
}

# Extract a value from a JSON file using a python expression on `d`.
# Usage: json_get <file> "<python expr>"
json_get() {
  python3 -c "
import json, sys
try:
    d = json.load(open(sys.argv[1]))
    print($2)
except Exception:
    print('')
" "$1" "$2" 2>/dev/null
}

echo -e "${BOLD}================================================${NC}"
echo -e "${BOLD} Eduflow End-to-End Test${NC}"
echo -e "${BOLD} Target: $BASE_URL${NC}"
echo -e "${BOLD}================================================${NC}"
echo

# 1. Register
step "1. Register user baru ($TEST_EMAIL)"
REGISTER_FILE="$TMP_DIR/register.json"
REGISTER_HTTP=$(curl -s -o "$REGISTER_FILE" -w "%{http_code}" -X POST "$BASE_URL/api/auth/register" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\",\"name\":\"$TEST_NAME\"}")
if [ "$REGISTER_HTTP" = "201" ]; then
  pass "POST /api/auth/register -> 201"
else
  fail "POST /api/auth/register -> expected 201, got $REGISTER_HTTP ($(cat "$REGISTER_FILE"))"
fi

# 2. Login
step "2. Login"
LOGIN_FILE="$TMP_DIR/login.json"
LOGIN_HTTP=$(curl -s -o "$LOGIN_FILE" -w "%{http_code}" -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}")
if [ "$LOGIN_HTTP" = "200" ]; then
  pass "POST /api/auth/login -> 200"
else
  fail "POST /api/auth/login -> expected 200, got $LOGIN_HTTP ($(cat "$LOGIN_FILE"))"
fi

# 3. Simpan token
step "3. Simpan token JWT"
TOKEN=$(json_get "$LOGIN_FILE" "d.get('token', '')")
if [ -n "$TOKEN" ] && [[ "$TOKEN" == *.*.* ]]; then
  pass "Token tersimpan (${TOKEN:0:20}...)"
else
  fail "Token tidak ditemukan di response login"
fi
AUTH_HEADER="Authorization: Bearer $TOKEN"

# 4. List courses
step "4. List courses (katalog publik, tanpa token)"
COURSES_FILE="$TMP_DIR/courses.json"
COURSES_HTTP=$(curl -s -o "$COURSES_FILE" -w "%{http_code}" "$BASE_URL/api/courses")
COURSE_COUNT=$(json_get "$COURSES_FILE" "len(d) if isinstance(d, list) else 0")
if [ "$COURSES_HTTP" = "200" ] && [ "${COURSE_COUNT:-0}" -gt 0 ] 2>/dev/null; then
  pass "GET /api/courses -> 200, $COURSE_COUNT kursus ditemukan"
else
  fail "GET /api/courses -> expected 200 + non-empty list, got $COURSES_HTTP"
fi

COURSE_ID=$(json_get "$COURSES_FILE" "d[0]['_id'] if d else ''")
COURSE_TITLE=$(json_get "$COURSES_FILE" "d[0]['title'] if d else ''")
LESSON_COUNT=$(json_get "$COURSES_FILE" "len(d[0].get('lessons', [])) if d else 0")
echo -e "  ${YELLOW}courseId=$COURSE_ID title=\"$COURSE_TITLE\" lessons=$LESSON_COUNT${NC}"

# 5. Enroll
step "5. Enroll ke kursus \"$COURSE_TITLE\""
ENROLL_FILE="$TMP_DIR/enroll.json"
ENROLL_HTTP=$(curl -s -o "$ENROLL_FILE" -w "%{http_code}" -X POST "$BASE_URL/api/enrollments" \
  -H "$AUTH_HEADER" -H "Content-Type: application/json" \
  -d "{\"courseId\":\"$COURSE_ID\"}")
if [ "$ENROLL_HTTP" = "201" ]; then
  pass "POST /api/enrollments -> 201"
else
  fail "POST /api/enrollments -> expected 201, got $ENROLL_HTTP ($(cat "$ENROLL_FILE"))"
fi

# 6. Complete semua lesson sampai 100%
step "6. Complete semua lesson ($LESSON_COUNT lesson) sampai 100%"
COMPLETE_FILE="$TMP_DIR/complete.json"
ALL_COMPLETE_OK=true
if [ "${LESSON_COUNT:-0}" -gt 0 ] 2>/dev/null; then
  for (( i=1; i<=LESSON_COUNT; i++ )); do
    COMPLETE_HTTP=$(curl -s -o "$COMPLETE_FILE" -w "%{http_code}" -X POST "$BASE_URL/api/progress/complete" \
      -H "$AUTH_HEADER" -H "Content-Type: application/json" \
      -d "{\"courseId\":\"$COURSE_ID\",\"lessonOrder\":$i}")
    if [ "$COMPLETE_HTTP" != "200" ]; then
      ALL_COMPLETE_OK=false
      echo -e "  ${RED}lesson $i -> expected 200, got $COMPLETE_HTTP${NC}"
    fi
  done
else
  ALL_COMPLETE_OK=false
fi

FINAL_PERCENTAGE=$(json_get "$COMPLETE_FILE" "d.get('percentage', 0)")
if [ "$ALL_COMPLETE_OK" = true ] && [ "${FINAL_PERCENTAGE:-0}" = "100" ]; then
  pass "POST /api/progress/complete (x$LESSON_COUNT) -> percentage akhir 100%"
else
  fail "POST /api/progress/complete -> percentage akhir '$FINAL_PERCENTAGE' (expected 100)"
fi

# 7. Verifikasi progress
step "7. GET progress kursus tersebut"
PROGRESS_FILE="$TMP_DIR/progress.json"
PROGRESS_HTTP=$(curl -s -o "$PROGRESS_FILE" -w "%{http_code}" "$BASE_URL/api/progress/$COURSE_ID" -H "$AUTH_HEADER")
PROGRESS_PCT=$(json_get "$PROGRESS_FILE" "d.get('percentage', 0)")
if [ "$PROGRESS_HTTP" = "200" ] && [ "${PROGRESS_PCT:-0}" = "100" ]; then
  pass "GET /api/progress/:courseId -> 200, percentage=100"
else
  fail "GET /api/progress/:courseId -> got $PROGRESS_HTTP, percentage=$PROGRESS_PCT"
fi

# 8. Cek notifications (event MQTT butuh sedikit waktu untuk diproses)
step "8. Cek notifications"
sleep 2
NOTIF_FILE="$TMP_DIR/notifications.json"
NOTIF_HTTP=$(curl -s -o "$NOTIF_FILE" -w "%{http_code}" "$BASE_URL/api/notifications" -H "$AUTH_HEADER")
NOTIF_COUNT=$(json_get "$NOTIF_FILE" "len(d) if isinstance(d, list) else 0")
if [ "$NOTIF_HTTP" = "200" ] && [ "${NOTIF_COUNT:-0}" -ge 2 ] 2>/dev/null; then
  pass "GET /api/notifications -> 200, $NOTIF_COUNT notifikasi ditemukan"
  python3 -c "
import json
for n in json.load(open('$NOTIF_FILE')):
    print('   -', n.get('message'))
"
else
  fail "GET /api/notifications -> got $NOTIF_HTTP, $NOTIF_COUNT notifikasi (expected >= 2)"
fi

echo
echo -e "${BOLD}================================================${NC}"
echo -e "${BOLD} Ringkasan: ${GREEN}$PASS_COUNT PASS${NC}${BOLD}, ${RED}$FAIL_COUNT FAIL${NC}"
echo -e "${BOLD}================================================${NC}"

if [ "$FAIL_COUNT" -eq 0 ]; then
  echo -e "${GREEN}${BOLD}SEMUA TEST LULUS${NC}"
  exit 0
else
  echo -e "${RED}${BOLD}ADA TEST YANG GAGAL${NC}"
  exit 1
fi
