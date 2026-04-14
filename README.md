# S3 Demo App

A practical teaching tool showing how S3 operations work via a real REST API.

## Setup

**1. Fill in `.env`**

```
AWS_ACCESS_KEY_ID=AKIAxxxxxxxxxxxxxxxxx
AWS_SECRET_ACCESS_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
AWS_REGION=us-east-1
S3_BUCKET_NAME=my-bucket-name
PORT=3000
```

**2. IAM permissions needed on the bucket**

```json
{
  "Effect": "Allow",
  "Action": [
    "s3:ListBucket",
    "s3:GetObject",
    "s3:PutObject",
    "s3:DeleteObject"
  ],
  "Resource": [
    "arn:aws:s3:::your-bucket-name",
    "arn:aws:s3:::your-bucket-name/*"
  ]
}
```

**3. Start**

```bash
docker compose up --build
```

**4. Stop**
```bash
docker compose down
```

**5. Clean Up**
```bash
docker system prune -af
```

| Service  | URL                   |
|----------|-----------------------|
| Frontend | http://localhost:8080 |
| API      | http://localhost:3000 |

---

## What Each API Route Teaches

| Route | SDK Call | Concept |
|-------|----------|---------|
| `GET /api/health` | `HeadBucketCommand` | Verify credentials + bucket access |
| `GET /api/objects` | `ListObjectsV2Command` | Pagination, prefix filtering |
| `GET /api/presign/:key` | `getSignedUrl` | Temporary access without making bucket public |
| `POST /api/upload` | `PutObjectCommand` | Multipart upload, ContentType |
| `DELETE /api/objects/:key` | `DeleteObjectCommand` | Object lifecycle |
| `GET /api/raw/list` | `ListObjectsV2Command` | Raw SDK response shape (`$metadata`, etc.) |

## CORS Note

If your S3 bucket blocks CORS (text/JSON file preview in-browser won't work),
add this CORS config to your bucket in the AWS Console:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "PUT"],
    "AllowedOrigins": ["http://localhost:8080"],
    "ExposeHeaders": []
  }
]
```
