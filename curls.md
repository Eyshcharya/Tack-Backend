# API Curl Examples

## Base URL
```
http://localhost:3001/api
```

---

## Authentication

### Register
```bash
curl -X POST "http://localhost:3001/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "username": "testuser",
    "password": "Password123!"
  }'
```

### Login
```bash
curl -X POST "http://localhost:3001/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "Password123!"
  }'
```

### Refresh Token
```bash
curl -X POST "http://localhost:3001/api/auth/refresh" \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "YOUR_REFRESH_TOKEN"
  }'
```

---

## Stitches

### Get All Stitches
```bash
curl -X GET "http://localhost:3001/api/stitches" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Accept: application/json"
```

### Get All Stitches (with pagination)
```bash
curl -X GET "http://localhost:3001/api/stitches?page=1&limit=20" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Accept: application/json"
```

### Get Stitches Sorted by Upvotes
```bash
curl -X GET "http://localhost:3001/api/stitches?sortBy=upvoteCount&sortOrder=desc" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Accept: application/json"
```

### Get Stitches by Author
```bash
curl -X GET "http://localhost:3001/api/stitches?authorId=USER_ID_HERE" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Accept: application/json"
```

### Get Stitches by Tag
```bash
curl -X GET "http://localhost:3001/api/stitches?tag=summer" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Accept: application/json"
```

### Get Single Stitch
```bash
curl -X GET "http://localhost:3001/api/stitches/STITCH_ID" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Accept: application/json"
```

### Create Stitch (with images)
```bash
curl -X POST "http://localhost:3001/api/stitches" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "title=My Outfit" \
  -F "content=Check out this look!" \
  -F "tags=[\"summer\", \"casual\"]" \
  -F "isDraft=false" \
  -F "images=@/path/to/image1.jpg" \
  -F "images=@/path/to/image2.jpg"
```

### Create Stitch (without images)
```bash
curl -X POST "http://localhost:3001/api/stitches" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "title=Text Post" \
  -F "content=No images here" \
  -F "isDraft=false"
```

### Update Stitch
```bash
curl -X PATCH "http://localhost:3001/api/stitches/STITCH_ID" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "title=Updated Title" \
  -F "content=Updated content"
```

### Update Stitch (with new images, keeping existing ones)
```bash
curl -X PATCH "http://localhost:3001/api/stitches/STITCH_ID" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "imageUrls=[\"https://existing-image-url.com/image.jpg\"]" \
  -F "images=@/path/to/new-image.jpg"
```

### Delete Stitch
```bash
curl -X DELETE "http://localhost:3001/api/stitches/STITCH_ID" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Upload Images (Legacy)
```bash
curl -X POST "http://localhost:3001/api/stitches/upload-images" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "images=@/path/to/image1.jpg" \
  -F "images=@/path/to/image2.jpg"
```

---

## Facial Analysis

### Get Remaining Daily Analysis Limit
```bash
curl -X GET "http://localhost:3001/api/facial-analysis/limits" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Accept: application/json"
```

---

## Stylist

### Get Remaining Daily Message Limit
```bash
curl -X GET "http://localhost:3001/api/stylist/limits" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Accept: application/json"
```

---

## Notes

- Replace `YOUR_JWT_TOKEN` with the `accessToken` from the login response
- Replace `STITCH_ID` with an actual stitch UUID
- Replace `USER_ID_HERE` with an actual user UUID
- For file uploads, replace `/path/to/image.jpg` with actual file paths
- Tokens expire after 15 minutes; use the refresh endpoint to get a new one
