#!/usr/bin/env bash
# Eduflow deploy helper. Thin wrapper around docker compose for
# environments without `make`. See Makefile for the same commands.
#
# Usage: ./deploy.sh <up|down|logs|restart|seed|test>

set -euo pipefail

CMD="${1:-}"

case "$CMD" in
  up)
    echo "Building and starting all 15 containers..."
    docker compose up -d --build
    ;;
  down)
    echo "Stopping and removing all containers (volumes are kept)..."
    docker compose down
    ;;
  logs)
    docker compose logs -f
    ;;
  restart)
    echo "Restarting all containers..."
    docker compose restart
    ;;
  seed)
    echo "Forcing a course-service reseed (drops courses collection, restarts service)..."
    docker compose exec mongodb mongosh --quiet --eval "db.getSiblingDB('eduflow').courses.deleteMany({})"
    docker compose restart course-service
    echo "Done. course-service will insert the 3 sample courses again on next startup."
    ;;
  test)
    ./test.sh
    ;;
  *)
    echo "Usage: $0 <up|down|logs|restart|seed|test>"
    echo
    echo "  up       Build images and start all containers"
    echo "  down     Stop and remove all containers"
    echo "  logs     Follow logs of all containers"
    echo "  restart  Restart all containers"
    echo "  seed     Force course-service to reseed sample courses"
    echo "  test     Run the end-to-end test suite (test.sh)"
    exit 1
    ;;
esac
