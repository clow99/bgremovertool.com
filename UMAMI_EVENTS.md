# Umami Analytics Events

This document lists all the custom events tracked in the application using Umami Analytics. test

## Authentication Events

### `sign-in-clicked`

- **Component**: `AuthButton.js`
- **Trigger**: When user clicks the "Sign in with Google" button
- **Purpose**: Track sign-in attempts

### `sign-out`

- **Component**: `AuthButton.js`
- **Trigger**: When user clicks the "Sign out" button
- **Purpose**: Track sign-out actions

## Upload Events

### `upload-requires-signin`

- **Component**: `MultiUploadDropzone.js`
- **Trigger**: When unauthenticated user tries to upload
- **Purpose**: Track conversion blockers for unauthenticated users

### `batch-upload-started`

- **Component**: `MultiUploadDropzone.js`
- **Trigger**: When user drops/selects files for batch upload
- **Properties**: `count` - number of files uploaded
- **Purpose**: Track batch upload usage and file counts

## Background Removal Events

### `background-removal-started`

- **Component**: `UploadWidget.js`
- **Trigger**: When user submits image for preview background removal
- **Purpose**: Track preview generation attempts

### `background-removal-success`

- **Component**: `UploadWidget.js`
- **Trigger**: When preview background removal completes successfully
- **Purpose**: Track successful preview generations

### `background-removal-error`

- **Component**: `UploadWidget.js`
- **Trigger**: When preview background removal fails
- **Purpose**: Track errors in background removal process

## Download Events

### `preview-download`

- **Component**: `UploadWidget.js`
- **Trigger**: When user downloads the preview (500px) image
- **Purpose**: Track free preview downloads

### `full-quality-download-started`

- **Component**: `UploadWidget.js`
- **Trigger**: When user clicks to download full-quality image
- **Purpose**: Track full-quality download attempts

### `full-quality-download-success`

- **Component**: `UploadWidget.js`
- **Trigger**: When full-quality download completes successfully
- **Purpose**: Track successful credit usage

### `full-quality-download-error`

- **Component**: `UploadWidget.js`
- **Trigger**: When full-quality download fails
- **Purpose**: Track download errors

### `insufficient-credits`

- **Component**: `UploadWidget.js`
- **Trigger**: When user tries to download full-quality without credits (402 error)
- **Purpose**: Track upsell opportunities

## Subscription & Payment Events

### `subscription-clicked`

- **Component**: `SubscribeButton.js`
- **Trigger**: When user clicks any subscription button
- **Properties**: `plan` - the price key (e.g., "pro-monthly")
- **Purpose**: Track subscription interest by plan

### `checkout-redirect`

- **Component**: `SubscribeButton.js`
- **Trigger**: When user is redirected to Stripe checkout
- **Properties**: `plan` - the price key
- **Purpose**: Track checkout funnel entry

### `credits-purchased`

- **Component**: `SubscribeButton.js`
- **Trigger**: When credits are successfully added (no redirect case)
- **Properties**: `plan` - the price key
- **Purpose**: Track successful credit purchases

### `checkout-error`

- **Component**: `SubscribeButton.js`
- **Trigger**: When checkout session creation fails
- **Properties**: `plan` - the price key
- **Purpose**: Track checkout errors

## Implementation Notes

All events check for `window.umami` availability before tracking to prevent errors if the script hasn't loaded yet.

Example usage in code:

```javascript
if (window.umami) window.umami.track("event-name", { property: "value" });
```

## Analytics Dashboard

These events can be viewed in your Umami dashboard at:

- Website ID: `4a24784c-8907-40a4-b65f-749f466a0584`
- Update the script URL in `app/layout.js` from `https://your-umami-instance.com/script.js` to your actual Umami instance URL

## Key Metrics to Monitor

1. **Conversion Funnel**:

   - `sign-in-clicked` → `batch-upload-started` → `background-removal-success` → `full-quality-download-success`

2. **Revenue Indicators**:

   - `insufficient-credits` (upsell opportunity)
   - `subscription-clicked` → `checkout-redirect` → `credits-purchased`

3. **Product Quality**:

   - Success rate: `background-removal-success` / `background-removal-started`
   - Download success rate: `full-quality-download-success` / `full-quality-download-started`

4. **User Engagement**:
   - Average files per `batch-upload-started` event
   - Preview vs full-quality download ratio
