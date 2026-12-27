// The site takes the language of the browser at the first visit, so every test must say which one that is.
// The tests read Italian texts. With SITE_LANG=en the checks that fit every language run in English.
const LANG = process.env.SITE_LANG || 'it', LOCALES = { it: 'it-IT', en: 'en-GB' };

function speaking(browser, lang = LANG) {
  const make = browser.newContext.bind(browser);
  browser.newContext = (options = {}) => make({ locale: LOCALES[lang], ...options });
  browser.newPage = async options => (await browser.newContext(options)).newPage();
  return browser;
}
module.exports = { speaking, LANG };
