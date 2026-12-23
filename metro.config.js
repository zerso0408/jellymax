// Learn more https://docs.expo.io/guides/customizing-metro
// getSentryExpoConfig wraps expo/metro-config's getDefaultConfig and adds
// debug-ID injection so uploaded source maps match released bundles.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getSentryExpoConfig(__dirname);

// Add Hermes parser
config.transformer.hermesParser = true;

// Evaluate a module on first use instead of at import, so the player, cast and
// TV graphs stay unevaluated until a screen needs them. Only named imports are
// inlined. Default and namespace imports compile to `_interopDefault(require())`
// and `_interopNamespace(require())`, which the inliner does not match, so they
// stay eager. A bare `import "x"` stays a plain `require("x")` in its position,
// except when the file also names a specifier of "x": the two merge into one
// inlined binding. Expo Router's sync context map defines each route as a lazy
// getter, so a route loads when the router reads it: the layouts and the
// children of each rendered navigator, not all of `app/`.
const defaultGetTransformOptions = config.transformer.getTransformOptions;
config.transformer.getTransformOptions = async (...args) => {
  const options = await defaultGetTransformOptions(...args);
  return {
    ...options,
    transform: { ...options.transform, inlineRequires: true },
  };
};

// When enabled, the optional code below will allow Metro to resolve
// and bundle source files with TV-specific extensions
// (e.g., *.ios.tv.tsx, *.android.tv.tsx, *.tv.tsx)
//
// Metro will still resolve source files with standard extensions
// as usual if TV-specific files are not found for a module.
//
if (process.env?.EXPO_TV === "1") {
  const originalSourceExts = config.resolver.sourceExts;
  const tvSourceExts = [
    ...originalSourceExts.map((e) => `tv.${e}`),
    ...originalSourceExts,
  ];
  config.resolver.sourceExts = tvSourceExts;
}

// The web build swaps packages that have no usable web entry for stand-ins in
// packages/web/: react-native-track-player ships none (its `main` points at an
// unbuilt lib/), and expo-notifications' web build throws from most of what
// the app calls. @gorhom/bottom-sheet does work there, but its sheets span a
// desktop window: they open as dialogs. Native builds never see these files.
const WEB_STAND_INS = {
  "react-native-track-player": "packages/web/react-native-track-player.ts",
  "expo-notifications": "packages/web/expo-notifications.ts",
  "expo-secure-store": "packages/web/expo-secure-store.ts",
  "@gorhom/bottom-sheet": "packages/web/bottom-sheet.tsx",
};
// iOS takes the sheets through a switch that opens them as windows on the
// iPad, see the stand-in. The switch itself reaches the package.
const IOS_STAND_INS = {
  "@gorhom/bottom-sheet": "packages/ipad/bottom-sheet.tsx",
};
// The pages under the open player keep their window size, see the stand-in.
const WINDOW_DIMENSIONS =
  /react-native-web[\\/]dist[\\/](cjs[\\/])?exports[\\/]useWindowDimensions[\\/]index\.js$/;
// A gradient that needs no measuring, see the stand-in.
const LINEAR_GRADIENT =
  /expo-linear-gradient[\\/](build|src)[\\/]NativeLinearGradient\.web\.(js|tsx)$/;
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const iosStandIn = platform === "ios" && IOS_STAND_INS[moduleName];
  const fromStandIn =
    iosStandIn &&
    require("node:path").resolve(context.originModulePath) ===
      require("node:path").join(__dirname, iosStandIn);
  const standIn =
    (platform === "web" && WEB_STAND_INS[moduleName]) ||
    (!fromStandIn && iosStandIn);
  if (standIn) {
    return {
      type: "sourceFile",
      filePath: require("node:path").join(__dirname, standIn),
    };
  }
  const resolved = (defaultResolveRequest ?? context.resolveRequest)(
    context,
    moduleName,
    platform,
  );
  // By file, since the app's own import never names either module.
  if (platform === "web" && LINEAR_GRADIENT.test(resolved.filePath ?? "")) {
    return {
      type: "sourceFile",
      filePath: require("node:path").join(
        __dirname,
        "packages/web/NativeLinearGradient.tsx",
      ),
    };
  }
  return platform === "web" && WINDOW_DIMENSIONS.test(resolved.filePath ?? "")
    ? {
        type: "sourceFile",
        filePath: require("node:path").join(
          __dirname,
          "packages/web/useWindowDimensions.ts",
        ),
      }
    : resolved;
};

// A browser tab reaches Seerr and Streamystats through the dev server. Loaded
// here because only a running server asks for middleware, an export never does.
const defaultEnhanceMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  require("tsx/cjs");
  const { devProxy } = require("./scripts/devProxy.ts");
  return devProxy(defaultEnhanceMiddleware?.(middleware, server) ?? middleware);
};

// config.resolver.unstable_enablePackageExports = false;

module.exports = config;
