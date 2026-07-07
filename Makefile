.PHONY: up down logs restart seed test

# Build images and start all 15 containers
up:
	docker compose up -d --build

# Stop and remove all containers (named volumes are kept)
down:
	docker compose down

# Follow logs of all containers
logs:
	docker compose logs -f

# Restart all containers
restart:
	docker compose restart

# Force course-service to reseed the 3 sample courses
seed:
	docker compose exec mongodb mongosh --quiet --eval "db.getSiblingDB('eduflow').courses.deleteMany({})"
	docker compose restart course-service
	@echo "Done. course-service will insert the 3 sample courses again on next startup."

# Run the end-to-end test suite
test:
	./test.sh
