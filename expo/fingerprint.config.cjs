/**
 * What decides whether an over-the-air update fits an installed app (`runtimeVersion` in app.config.ts).
 * Expo's defaults also count icons, package.json scripts and .gitignore as native code, so touching any of
 * them cut every installed app off from updates until the next TestFlight build. JavaScript runs the same
 * with the old icon, so those no longer count.
 *
 * Setting `sourceSkips` replaces the defaults, so the first six repeat them. Changing this list is itself
 * a native change: it needs a new build.
 */
module.exports = {
  sourceSkips: [
    'PackageJsonAndroidAndIosScriptsIfNotContainRun',
    'ExpoConfigVersions',
    'ExpoConfigRuntimeVersionIfString',
    'EasJson',
    'Easignore',
    'AutolinkingConfigPaths',

    'ExpoConfigAssets',
    'PackageJsonScriptsAll',
    'GitIgnore',
  ],
};
