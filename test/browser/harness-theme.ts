/**
 * Harness theme tokens for the gallery.
 *
 * These are verbatim copies of the two token stylesheets DSH ships in
 * `@deepseek-ai/dsh-client-ui-theme`. The gallery needs them so screenshots
 * carry the same colours a live chat shows; the components themselves only
 * declare fallbacks. Refresh the copies with:
 *
 *   cp "$DSH_INSTALL_DIR"/node_modules/@deepseek-ai/dsh-client-ui-theme/src/styles/{base,design-platform}.css test/browser/theme/
 */
import base from './theme/base.css?raw'
import platform from './theme/design-platform.css?raw'

export function harnessThemeCss(): readonly string[] {
  return [base, platform]
}
