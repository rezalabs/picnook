# Changelog

All notable changes to Picnook are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

The public surface is the set of tools and their behaviour in the browser. Anything that changes an output file, an output format, or a tool's verdict is a breaking change for the purposes of the version number.

## [Unreleased]

## [1.0.2] - 2026-12-29

### Fixed

- Stop Clean from claiming hidden data is absent and warn that invisible SVG text stays readable in the source.
- Show how many images the batch save writes, such as Save all 5 as ZIP, and add Save selected beside it on desktop and mobile.
- Label the two ways to switch tools Use original and Use edited image, and keep the edited path beside Save on mobile.

## [1.0.1] - 2026-12-28

### Security

- Update Alpine packages in the nginx container image to close published advisories.

## [1.0.0] - 2026-12-28

### Added

- Compress images to a chosen quality or a target file size, with palette reduction for PNG and minification for SVG.
- Convert images to JPEG, PNG, WebP, or AVIF where the browser can write the format.
- Resize by exact pixels, percentage, or a maximum, and crop, turn, and mirror by mouse, touch, or keyboard.
- Clean reads a file's hidden data, including GPS position, and removes it from JPEG, PNG, and WebP without re-encoding.
- Make a favicon set with live preview, a web manifest, and HTML to copy.
- Open many images at once, including a dropped folder, and save the results as one ZIP.
- Limit the longest side while compressing, so large photos are resized and compressed in one step.
- Remember tool settings on the device, with a reset for each tool.
- Put settings before the file list on phones, keep a Save bar within reach, and share results to other apps.
- Save with Ctrl+S or Cmd+S.
- Drop or paste an image anywhere, copy a result, and carry a result on to another tool.
- Compare versions side by side on a checked, white, or black background, with names hidden and order shuffled if wanted.
- Paste SVG code on any page or into a paste box; each drawing in a pasted reply opens separately, and broken SVG is repaired with a report of what changed.
- Compare before-and-after results, switch between light and dark themes, work offline, and install as an app.
- Enforce a content security policy that blocks background connections to other servers.
