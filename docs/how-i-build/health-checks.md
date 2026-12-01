# Backend health checks

Health endpoints are part of `SharedModule` and are registered automatically
for every backend service. Individual services do not import or configure a
health module.

The configured HTTP prefix remains in effect:

| Service | Liveness | Readiness |
| --- | --- | --- |
| gateway | `/api/health/live` | `/api/health/ready` |
| core-service | `/core-service/health/live` | `/core-service/health/ready` |
| auth-service | `/auth-service/health/live` | `/auth-service/health/ready` |
| document-service | `/document-service/health/live` | `/document-service/health/ready` |

## Readiness configuration

The shared module derives readiness checks from the existing shared-module
configuration. When a service includes `SharedModuleFeatures.PrismaModule`,
the shared health module automatically checks that Prisma client. Services
without Prisma receive process-only readiness. No health-specific setup is
required in an individual service.

## Semantics

- **Liveness** is process-only and never checks MongoDB. A database incident
  must not trigger healthy application processes to restart.
- **Readiness** indicates whether the service can accept traffic. Core-service
  and auth-service use the Prisma client already registered by SharedModule.
  A failed MongoDB ping returns HTTP 503 without exposing connection details
  or credentials.
- Gateway readiness is independent of downstream services. A downstream
  outage must not make the gateway itself unready.
- Document-service readiness is process-only because it does not maintain a
  persistent database connection required for every request.
- Health routes are public for internal authentication guards. Gateway health
  routes bypass request throttling so probes are not starved by application
  traffic.

## Deployment notes

The active release workflows deploy backend services to Vercel and the portal
to Cloudflare Pages. The previous Kubernetes deployment workflow is no longer
part of the active release path.
