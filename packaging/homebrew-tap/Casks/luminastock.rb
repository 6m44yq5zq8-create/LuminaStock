cask "luminastock" do
  arch arm: "arm64", intel: "x64"

  version "1.2.3"
  sha256 :no_check
  # Tip: After publishing macOS DMGs on GitHub Releases, you can optionally replace `:no_check` with:
  # sha256 arm: "<arm64-dmg-sha256-from-SHA256SUMS.txt>",
  #        intel: "<x64-dmg-sha256-from-SHA256SUMS.txt>"

  url "https://github.com/6m44yq5zq8-create/LuminaStock/releases/download/v#{version}/LuminaStock-#{version}-mac-#{arch}.dmg",
      verified: "github.com/6m44yq5zq8-create/LuminaStock/"
  name "LuminaStock"
  desc "Local-first multi-market stock terminal with 4-split charts, AST backtester & portfolio X-ray"
  homepage "https://github.com/6m44yq5zq8-create/LuminaStock"

  livecheck do
    url :url
    strategy :github_latest
  end

  app "LuminaStock.app"

  zap trash: [
    "~/Library/Application Support/luminastock",
    "~/Library/Preferences/com.luminastock.app.plist",
    "~/Library/Saved Application State/com.luminastock.app.savedState",
  ]
end
