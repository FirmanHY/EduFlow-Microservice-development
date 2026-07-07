# Eduflow — Architecture Diagram

## Request flow (synchronous, via Traefik)

```mermaid
flowchart LR
    Client(["Client / curl"])

    subgraph Edge["Edge"]
        Traefik["Traefik\n(:80 web, :8080 dashboard)"]
    end

    subgraph Apps["Application services"]
        Auth["auth-service\n:3001"]
        User["user-service\n:3002"]
        Course["course-service\n:3003"]
        Enrollment["enrollment-service\n:3004"]
        Progress["progress-service\n:3005"]
        Notification["notification-service\n:3006"]
    end

    subgraph Data["Data stores"]
        Postgres[("PostgreSQL")]
        Mongo[("MongoDB")]
        Redis[("Redis")]
    end

    Broker(["Mosquitto MQTT broker"])

    Client --> Traefik
    Traefik -- "/api/auth/*" --> Auth
    Traefik -- "/api/users/* (jwt-auth)" --> User
    Traefik -- "/api/courses (GET, public)" --> Course
    Traefik -- "/api/courses (POST/PUT/DELETE, jwt-auth)" --> Course
    Traefik -- "/api/enrollments/* (jwt-auth)" --> Enrollment
    Traefik -- "/api/progress/* (jwt-auth)" --> Progress
    Traefik -- "/api/notifications/* (jwt-auth)" --> Notification

    Traefik -. "ForwardAuth: GET /verify" .-> Auth

    Auth --> Postgres
    Auth --> Redis
    User --> Postgres
    Enrollment --> Postgres
    Course --> Mongo
    Progress --> Mongo
    Notification --> Redis

    Enrollment -. "GET /:userId" .-> User
    Enrollment -. "GET /:courseId" .-> Course
    Progress -. "GET /?courseId=" .-> Enrollment
    Progress -. "GET /:courseId" .-> Course
    Notification -. "GET /:courseId (title lookup)" .-> Course
```

## Event flow (asynchronous, via MQTT)

```mermaid
flowchart LR
    Enrollment["enrollment-service"] -- "publish\neduflow/events/enrollment\n{event: user.enrolled}" --> Broker(["Mosquitto\neduflow/events/#"])
    Progress["progress-service"] -- "publish\neduflow/events/progress\n{event: course.completed}" --> Broker
    Broker -- "subscribe eduflow/events/#" --> Notification["notification-service"]
    Notification -- "LPUSH notifications:&lt;userId&gt;" --> Redis[("Redis")]
```

## Observability

```mermaid
flowchart LR
    NodeExporter["node-exporter\n(host metrics)"]
    Cadvisor["cadvisor\n(per-container metrics)"]
    Prometheus["Prometheus\n:9090"]
    Grafana["Grafana\n:3100"]

    NodeExporter -- scrape 15s --> Prometheus
    Cadvisor -- scrape 15s --> Prometheus
    Prometheus -- datasource --> Grafana
```

See [README.md](../README.md) for the full container list, routing table, and endpoint reference.
