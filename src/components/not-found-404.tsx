// 404 (P-35, T-036, D-20): live's Astra 404 body (title, sub-title, search form) with its Astra styling
// (error-404.css, scoped to .d404-shell, which carries live's error404 <body> classes).
// Not copied: the stock Astra theme header and footer live also prints on its 404 (BUG-02: placeholder
// "#services/#reviews" menu, big logo, "Powered by Astra" bar). The search goes to the causes list
// (`/causes/?q=`), since the site has no WordPress search.
import "@/styles/dc/error-404.css";

const BODY =
  "error404 wp-custom-logo wp-embed-responsive wp-theme-astra ast-desktop ast-separate-container ast-two-container " +
  "ast-no-sidebar astra-4.14.0 ast-inherit-site-logo-transparent ast-hfb-header elementor-default elementor-kit-22";

export function NotFound404() {
  return (
    <div className={`d404-shell ${BODY}`}>
      <div id="page" className="hfeed site">
        <div id="content" className="site-content">
          <div className="ast-container">
            <div id="primary" className="content-area primary">
              <section className="error-404 not-found">
                <div className="ast-404-layout-1">
                  <header className="page-header">
                    <h1 className="page-title">This page doesn&apos;t seem to exist.</h1>
                  </header>
                  <div className="page-content">
                    <h3 className="page-sub-title">It looks like the link pointing here was faulty. Maybe try searching?</h3>
                    <div className="ast-404-search">
                      <div className="widget widget_search">
                        <form role="search" method="get" className="search-form" action="/causes/">
                          <label htmlFor="search-field">
                            <span className="screen-reader-text">Search for:</span>
                            <input type="search" id="search-field" className="search-field" placeholder="Search..." name="q" />
                            <button className="search-submit ast-search-submit" aria-label="Search Submit">
                              <span hidden>Search</span>
                              <i>
                                <span className="ast-icon icon-search">
                                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="-893 477 142 142" aria-hidden="true">
                                    <path d="M-787.4,568.7h-6.3l-2.4-2.4c7.9-8.7,12.6-20.5,12.6-33.1c0-28.4-22.9-51.3-51.3-51.3 c-28.4,0-51.3,22.9-51.3,51.3c0,28.4,22.9,51.3,51.3,51.3c12.6,0,24.4-4.7,33.1-12.6l2.4,2.4v6.3l39.4,39.4l11.8-11.8L-787.4,568.7 L-787.4,568.7z M-834.7,568.7c-19.7,0-35.5-15.8-35.5-35.5c0-19.7,15.8-35.5,35.5-35.5c19.7,0,35.5,15.8,35.5,35.5 C-799.3,553-815,568.7-834.7,568.7L-834.7,568.7z" />
                                  </svg>
                                </span>
                              </i>
                            </button>
                          </label>
                          <input type="submit" className="search-submit" value="Search" />
                        </form>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
