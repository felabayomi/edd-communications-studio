# Automatic public image hosting

This connects protected Studio uploads to the existing public image project:
- Project ID: 81f10d31-ac38-41ca-8605-443e63d025a6
- Public origin: https://gorgeous-starburst-efcdd3.netlify.app
- Repository: felabayomi/edd-communications-studio
- Image site code: public-image-site/

The image project serves only GET/HEAD images. Studio retains authenticated upload and owner/admin deletion. New images use a site-wide email-images Blobs store in the public project, with unique permanent URLs. Uploading does not commit files or redeploy. Existing static image URLs are preserved during the one-time site deployment.

## Configure the public image project first

1. Keep a local copy of C:\\Users\\felix\\newsletter-public-images. Do not delete or replace that original folder.
2. In Netlify, select the existing gorgeous-starburst-efcdd3 project, not a new site. Link it to the existing GitHub repository felabayomi/edd-communications-studio, production branch main.
3. Before triggering its first Git deployment, set Base directory to public-image-site. Keep Package directory empty (or the same directory if required by the UI). The nested netlify.toml supplies npm run build, publish dist, and functions directory functions. This does not change the protected Studio project's root-directory build.
4. Add NETLIFY_IMAGE_TOKEN privately in Netlify environment settings, scoped to Builds, Production only. Use a Netlify personal access token with access to this image project. Do not paste the token into chat, GitHub, browser JavaScript, or content JSON. The runtime public image function needs no personal token; Netlify provides its own site's Blobs credentials.
5. Build and deploy this existing image project. The build obtains the currently published file inventory and immutable deployment URL from Netlify's API, copies every listed static file at its exact original path, verifies its SHA-1 digest, and refuses publication on any failure, wrong project, or concurrent deployment. It publishes only preserved public files; the token is not written into the output.
6. Inspect the log for the preserved file count. Test known older image URLs anonymously before enabling Studio's new upload target. Newly added local files are not silently uploaded by this migration; use Studio to upload holiday images after the connection is enabled.
7. Keep this image project public. Its function has no upload/delete/list endpoint. Do not remove Studio's existing deployment protection.

## Then configure the protected Studio project

1. Add PUBLIC_IMAGE_UPLOADS=true and NETLIFY_IMAGE_TOKEN privately in its Netlify environment settings, Functions scope, Production context only. The token must have access to the public image project's Blobs. The fixed site ID/origin are in server/image-target.js; no site ID needs to be pasted again.
2. Redeploy Studio after saving those variables. Do not enable this setting on untrusted previews. If the token is missing, the upload fails closed rather than silently publishing to a different site.
3. Upload an image while signed in as a Studio editor. The same automated optimisation and verification run. The returned URL must start with https://gorgeous-starburst-efcdd3.netlify.app/email-images/ and pass the no-cookies image check.
4. Open that URL in an InPrivate window, generate a fresh letter package, and test on another device. Previously generated packages do not update automatically.

If the public host has not been deployed yet, verification fails and Studio retains the local preview. Disable PUBLIC_IMAGE_UPLOADS to restore the original Studio store if troubleshooting; old protected-host images still need replacement URLs for email recipients. Existing local Studio Blobs are not migrated or deleted. Uploaded image files are public assets; only publish images intended for recipients.

The build token is also used to preserve existing static assets on later image-site deployments. Do not remove it from the image project's build environment unless a reviewed replacement preservation method is installed.

## Verification completed in this change

Automated tests cover configured versus local storage, authenticated upload with public URL generation, anonymous image serving, preservation of exact legacy paths and bytes, refusal on digest/download/concurrency errors, and exclusion of token headers from public file downloads. Live cross-site Blobs access, Netlify repo linking, initial preservation inventory, deployment, and director-device rendering still require setup and verification.

References:
https://docs.netlify.com/build/data-and-storage/netlify-blobs/
https://docs.netlify.com/build/configure-builds/monorepos/
https://open-api.netlify.com/
