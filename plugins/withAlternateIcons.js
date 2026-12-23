/**
 * Adds alternate app icons (the Pro one) to the iOS project: one icon set per
 * entry in app.json, { "AppIcon-Paper": "./path.png" }, and the build setting
 * that tells Xcode to include them. The PNGs must be 1024 x 1024 with no transparency.
 */
const { IOSConfig, withDangerousMod, withXcodeProject } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

module.exports = function withAlternateIcons(config, icons) {
  config = withDangerousMod(config, [
    'ios',
    (cfg) => {
      const { projectRoot } = cfg.modRequest;
      const assets = path.join(IOSConfig.Paths.getSourceRoot(projectRoot), 'Images.xcassets');
      for (const [name, file] of Object.entries(icons)) {
        const set = path.join(assets, `${name}.appiconset`);
        fs.mkdirSync(set, { recursive: true });
        fs.copyFileSync(path.join(projectRoot, file), path.join(set, `${name}.png`));
        const contents = {
          images: [{ filename: `${name}.png`, idiom: 'universal', platform: 'ios', size: '1024x1024' }],
          info: { version: 1, author: 'expo' },
        };
        fs.writeFileSync(path.join(set, 'Contents.json'), JSON.stringify(contents, null, 2));
      }
      return cfg;
    },
  ]);

  return withXcodeProject(config, (cfg) => {
    // Only the app target's configurations carry the main icon's name.
    for (const { buildSettings } of Object.values(cfg.modResults.pbxXCBuildConfigurationSection())) {
      if (buildSettings?.ASSETCATALOG_COMPILER_APPICON_NAME) {
        buildSettings.ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = `"${Object.keys(icons).join(' ')}"`;
      }
    }
    return cfg;
  });
};
