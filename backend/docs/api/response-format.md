# API Response Format

All `/api/v1/*` JSON responses are formatted by `App\Support\ApiResponse`:

## Success Envelope

```json
{
  "success": true,
  "message": "Products retrieved",
  "data": {}
}
```

## Error Envelope

```json
{
  "success": false,
  "message": "The given data was invalid.",
  "errors": {
    "email": ["The email field is required."]
  }
}
```

Unauthenticated requests to protected endpoints return `401` with `{"success": false, "message": "Unauthenticated."}` via `App\Exceptions\ApiExceptionRenderer`.
