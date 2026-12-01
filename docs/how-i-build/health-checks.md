# Backend health checks

All four backend services use the shared health module from
`@pawhaven/backend-core/health`. The shared module owns the controller,
liveness behavior, and readiness-check implementation. Services only pass
configuration for dependencies that are required to serve traffic.

The configured HTTP prefix remains in effect:

| Service | Liveness | Readiness |
| --- | --- | --- |
| gateway | `/api/health/live` | `/api/health/ready` |
| core-service | `/core-service/health/live` | `/core-service/health/ready` |
| auth-service | `/auth-service/health/live` | `/auth-service/health/ready` |
| document-service | `/document-service/health/live` | `/document-service/health/ready` |

## Semantics

- **Liveness** is process-only. It returns HTTP 200 while the NestJS event loop
  can respond. It must not check MongoDB; a database incident must not trigger
  healthy application processes to restart.
- **Readiness** indicates whether the service can accept traffic. Core-service
  and auth-service pass their MongoDB Prisma database-engine configuration to
  the shared module. It executes MongoDB's `ping` command through the
  existing Prisma client. A failed ping returns HTTP 503 and identifies the
  `mongodb` indicator without exposing driver errors, connection strings or
  credentials.
- Gateway readiness is deliberately independent of core-service and
  auth-service. Downstream outages must not make the gateway itself unready.
- Document-service readiness is process-only. It uses request-scoped external
  services such as Vercel Blob and does not maintain a database connection
  whose availability should gate all incoming traffic.
- Health routes do not require authentication. Gateway health routes bypass
  its request throttle so probes are not starved by application traffic.

## Deployment notes

The active release workflows deploy backend services to Vercel and the portal
to Cloudflare Pages. The former `deploy-k3s.yml` workflow and the CI/CD and
deployment-runbook documents referenced by the original health-check issue
are no longer present. Kubernetes probe manifests are therefore not part of
the active release path and are not presented here as production rollout
checks.

Vercel owns deployment lifecycle and runtime monitoring for the backend
services. The health routes are also available for external uptime checks and
for any future platform integration that supports HTTP readiness probes.
