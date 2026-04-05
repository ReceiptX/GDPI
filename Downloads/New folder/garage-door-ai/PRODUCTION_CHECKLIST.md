# Production Hardening Checklist

## Required Environment

Set these in `.env.local` (and deployment env):

```env
MOCK_MODE=false
NEXT_PUBLIC_SITE_URL=https://your-domain.com

STRIPE_SECRET_KEY=...
STRIPE_WEBHOOK_SECRET=...
STRIPE_PRICE_ON_DEMAND=price_...
STRIPE_PRICE_HOMEOWNER=price_...
STRIPE_PRICE_PRO=price_...

UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...

TELEMETRY_ADMIN_TOKEN=choose-a-secret
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=...
```

Optional:

```env
BILLING_EVENTS_KEY=billing:events
BILLING_EVENTS_LIMIT=500
BILLING_TTL_SECONDS=31536000
TELEMETRY_REDIS_KEY=telemetry:events
TELEMETRY_MAX_EVENTS=1000
ADMIN_REVIEW_TOKEN=choose-a-secret
ADMIN_NOTIFICATION_WEBHOOK_URL=https://hooks.slack.com/... or your automation endpoint
SPRINGSIGHT_ALERT_WEBHOOK_URL=https://hooks.slack.com/... or your automation endpoint
TECH_PHOTO_STORAGE_PROVIDER=local
TECH_UPLOADS_DIR=/absolute/path/for/tech-photo-storage
```

For S3 or R2 instead of local disk:

```env
TECH_PHOTO_STORAGE_PROVIDER=s3
TECH_S3_BUCKET=your-bucket
TECH_S3_REGION=us-east-1
TECH_S3_ENDPOINT=https://<account-or-provider-endpoint>
TECH_S3_ACCESS_KEY_ID=...
TECH_S3_SECRET_ACCESS_KEY=...
TECH_S3_PREFIX=tech-uploads
TECH_S3_FORCE_PATH_STYLE=false
```

## Verify Billing Persistence

1. Start app and create a checkout session.
2. Forward Stripe webhooks to local app:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

3. Complete a test payment in Stripe checkout.
4. Check saved state:

```text
GET /api/billing/status?userId=<your-user-id>
GET /api/billing/status?session_id=<checkout-session-id>
GET /api/billing/events?limit=20&token=<TELEMETRY_ADMIN_TOKEN>
```

## Verify Error Telemetry

Use:

```text
GET /api/telemetry/recent?limit=100&token=<TELEMETRY_ADMIN_TOKEN>
```

Then trigger an intentional API failure (bad payload or misconfigured service) and confirm the event is logged.

## Verify Operational Readiness

Use:

```text
GET /api/ops/health?token=<TELEMETRY_ADMIN_TOKEN>
```

Expect:
- `mode: "production"`
- `ready: true`
- all required checks set to `true`
- `techPhotoStorageProvider` matches your intended backend
- `techPhotoStorageReady` is `true`
- `supabase` is `true` if you want Postgres-backed SpringSight history

## Verify Tech Intake Workflow

1. Open `/tech-intake` and submit a test job with at least one photo.
2. Confirm the admin webhook receives the payload if `ADMIN_NOTIFICATION_WEBHOOK_URL` is configured.
3. Open `/admin/review?token=<ADMIN_REVIEW_TOKEN>` and confirm:
   - the submission appears in the queue
   - photos load from server storage
   - clicking `Send To AI Training` updates the status

## Verify SpringSight Monitor MVP

1. Open `/springsight/company` and confirm the demo company dashboard loads.
2. Open `/springsight/homeowner?device=ssm_demo_002` and confirm the homeowner-safe summary loads.
3. Register a monitor device:

```text
POST /api/springsight/devices/register
```

4. Run:

```bash
python ml/scripts/springsight_monitor_analyze.py --video path/to/door-cycle.mp4
```

5. POST the generated `apiUploadPayload` to:

```text
POST /api/springsight/analyses/upload
```

6. Confirm:
   - a device score update appears in the company dashboard
   - alert severity matches the uploaded signal quality
   - alert read actions work through `/api/springsight/alerts/:id/read`

## Verify SpringSight Live MVP

1. Open `/springsight/live`.
2. Register a real device for the installer company you plan to demo.
3. Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SPRINGSIGHT_ALERT_WEBHOOK_URL` if you want persistent history and live company notifications.
4. Install Python dependencies:

```bash
pip install -r ml/requirements.txt
```

5. Capture the healthy baseline:

```bash
python ml/scripts/springsight_live_monitor.py --config ml/configs/springsight-live.json --device-id <device-id> --api-base-url http://localhost:3000 --camera-source 0 --select-roi --capture-baseline --write-config
```

6. Capture one live cycle and upload it:

```bash
python ml/scripts/springsight_live_monitor.py --config ml/configs/springsight-live.json --run-once
```

7. Confirm:
   - the analysis JSON lands in `ml/output/live/<device-id>`
   - the company dashboard at `/springsight/company?company=<installer-company-id>` updates
   - the alert webhook receives the event if a non-normal condition is detected
