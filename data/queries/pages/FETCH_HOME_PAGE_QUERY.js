export const FETCH_HOME_PAGE_QUERY = `*[_type == "homePage" && _id == "homePage"][0]{
  title,
  seo{
    title,
    description,
    keywords,
    ogImage{ asset->{url}, hotspot },
    noIndex,
  }
}`