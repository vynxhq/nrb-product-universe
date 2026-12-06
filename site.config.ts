/**
 * Single place for every value that needs a decision before launch.
 * Nothing here is a product fact: all product facts come from products.json.
 *
 * Items marked NEEDS DECISION are defaults chosen so the build is not blocked.
 * They are listed in README.md, section "Decisions needed before launch".
 */
const config = {
  /** Brand name used in the typographic wordmark, page titles and the enquiry text. */
  brand: 'NRB HYDRAULICS',

  /**
   * NEEDS DECISION (project owner + NRB).
   * Staging is unlisted and kept out of search engines until NRB approves.
   * At launch set both to false. Every page reads these flags.
   */
  draftNotice: true,
  noIndex: true,

  /**
   * NEEDS DECISION (project owner): repository and base path.
   * GitHub Pages serves a project site under /<repository>/.
   * Change this one value if the repository is named differently, or set it to '/'
   * when the site moves to a domain root. Every asset and link follows it.
   */
  basePath: '/nrb-product-universe/',

  /** NEEDS DECISION: origin the site will be served from. Used for absolute links in PDFs. */
  siteOrigin: 'https://vynxhq.github.io',

  /** Removes the draft notice and no-index in one switch. Kept separate for clarity; same as the two flags above. */
  get isStaging() {
    return this.draftNotice || this.noIndex;
  },

  enquiry: {
    /**
     * NEEDS CONFIRMATION (NRB).
     * Sales email as printed in the Contact section of https://www.nrbhydro.com/ on 6 Dec 2026.
     * NRB should confirm this is the mailbox that should receive enquiries.
     */
    email: 'zehra@nrbhydro.com',
    emailSubject: 'Product enquiry from the NRB catalogue',
    /**
     * NEEDS DECISION (NRB). NRB's website lists no WhatsApp number.
     * Default: the first phone number printed on the website, as digits only with country code.
     * Set `whatsapp.enabled` to false to hide the WhatsApp button until NRB confirms.
     */
    whatsapp: {
      enabled: true,
      number: '919320430030',
      /** Shown next to the button so the buyer sees where the message goes. */
      display: '+91 9320 430 030',
    },
  },

  /** Decision 7 (NRB): show Parker cross-references on public pages. Off until NRB decides. */
  showParkerReferences: false,

  /** Decision 6 (NRB): NRB has issued part numbers for the rows flagged draft in the data. Off until confirmed. */
  draftPartNumbersConfirmed: false,

  /** Should-have 9: privacy-friendly analytics. Off by default: nothing is loaded, nothing is collected. */
  analytics: {
    enabled: false,
    /** Script URL of a self-hosted, cookie-free counter (Plausible or Umami). Ignored while `enabled` is false. */
    scriptUrl: '',
    dataDomain: '',
  },

  /** Default theme. The visitor's choice is remembered and overrides it. */
  defaultTheme: 'dark' as 'dark' | 'light',
  /** Default unit for dimensions. The visitor's choice is remembered and overrides it. */
  defaultUnit: 'in' as 'in' | 'mm',
}

export default config
export type SiteConfig = typeof config
