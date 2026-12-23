import ExpoModulesCore
import UIKit

/// Changes the Home Screen icon. The names are the icon sets that
/// plugins/withAlternateIcons.js adds to the app; nil is the normal icon.
public class AppIconModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AppIcon")

    AsyncFunction("getIcon") { @MainActor () async -> String? in
      return UIApplication.shared.alternateIconName
    }

    // iOS shows its own "You have changed the icon" alert when this works.
    AsyncFunction("setIcon") { @MainActor (name: String?) async throws in
      try await UIApplication.shared.setAlternateIconName(name)
    }
  }
}
