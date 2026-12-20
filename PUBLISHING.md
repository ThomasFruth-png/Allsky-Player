# Publish the repository

Suggested repository: `ThomasFruth-png/Allsky-Player`. If you choose a different name, update the documentation and issue-tracker links in the integration's manifest and the Marketplace link in the README.

1. Unzip the repository package. Upload the **contents of the archive** to the repository root, not the ZIP itself. The root must contain `hacs.json`, `README.md`, and `custom_components/`.
2. Suggested description: **A standalone Allsky camera and timelapse player for Home Assistant.** Suggested topics: `home-assistant`, `hacs`, `allsky`, `astronomy`.
3. Review rights to the camera artwork and choose a license before publishing under an open-source license. This package does not choose a license for you.
4. Test using the repository as a Marketplace custom repository. Once you are happy, create a GitHub Release tagged `v0.1.2`, matching the integration version. Marketplace reads GitHub Releases. No separate asset ZIP is required with this layout. A public GitHub repository does not automatically add the integration to the default Marketplace catalog.
5. For a first install, use a test Home Assistant instance. Marketplace should open the setup flow immediately after the first install; follow any restart instruction Home Assistant reports. Verify the sidebar entry appears as soon as setup succeeds.

Only the integration, assets and publishing documentation are in the package. Local logs, camera data, development previews, passwords and Home Assistant configuration are excluded.
