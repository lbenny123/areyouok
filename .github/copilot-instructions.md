# AreYouOk Project Instructions

## Project Overview
- **Framework**: Taro 4.x + React
- **Styling**: SCSS (Sass)
- **Platforms**: WeChat Mini Program (`weapp`), Alipay Mini Program (`alipay`), and others.
- **State Management**: React Hooks (useState, useEffect, useRef).

## Architecture & Structure
- **Pages**: Located in `src/pages/`. Each page folder contains `index.jsx`, `index.scss`, and optional `index.config.js`.
- **Routing**: Defined in `src/app.config.js`.
- **Components**: Reusable UI components in `src/components/`.
- **Services**: API definitions in `src/services/api.js`.
- **Utils**: Shared utilities in `src/utils/`.
- **Config**: Environment-specific configs in `config/` (dev, prod) and `src/config/`.

## Key Conventions

### 1. API & Networking
- **Request Wrapper**: Use `request` from `src/utils/request.js`.
- **Endpoints**: Define all API calls in `src/services/api.js`.
- **Error Handling**: `src/utils/request.js` handles global errors (401, etc.) and maps error codes using `ERROR_MESSAGE_MAP`.
- **Authentication**: Token management (access/refresh) is handled automatically in `request.js`.

### 2. Styling
- **Format**: SCSS files imported directly into components (`import './index.scss'`).
- **Global Styles**: `src/app.scss` and `src/styles/_variables.scss`.
- **Icons**: Iconfont used in `src/assets/iconfont/`.

### 3. Platform Specifics
- **File Extensions**: Use platform-specific extensions for divergent logic (e.g., `index.alipay.jsx`, `uma/index.alipay.js`).
- **Conditional Logic**: Use `Taro.getEnv()` or process.env.TARO_ENV for runtime checks if file separation isn't possible.

### 4. Configuration
- **App Config**: `src/app.config.js` controls pages, window appearance, and the **custom tab bar**.
- **Environment**: `src/config/index.js` exports constants like `BASE_URL`.

## Developer Workflows
- **Development**:
  - WeChat: `npm run dev:weapp`
  - Alipay: `npm run dev:alipay`
- **Build**:
  - WeChat: `npm run build:weapp`
  - Alipay: `npm run build:alipay`

## Critical Files
- `src/app.config.js`: Routing and TabBar configuration.
- `src/utils/request.js`: Core networking logic, interceptors, and auth flow.
- `src/services/api.js`: Centralized API endpoint definitions.
