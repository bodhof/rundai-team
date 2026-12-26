import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AreaChips, SearchBox, SearchResults, useSearchQuery } from '../components/Search';
import { AREAS, type Area } from '../lib/search';

// Suche über alle Bereiche
export function Search() {
  const { t } = useTranslation();
  const { query, setQuery } = useSearchQuery();
  const [params, setParams] = useSearchParams();
  const area = AREAS.find((a) => a === params.get('bereich')) ?? null;

  function setArea(a: Area | null) {
    setParams((p) => {
      if (a) p.set('bereich', a);
      else p.delete('bereich');
      return p;
    }, { replace: true });
    window.scrollTo(0, 0);
  }

  return (
    <>
      <h1>{t('search.title')}</h1>
      <SearchBox query={query} onQuery={setQuery} label={t('search.everywhere')} autoFocus={!query} />
      <AreaChips area={area} onArea={setArea} />
      {query ? <SearchResults query={query} areas={area ? [area] : AREAS} onArea={setArea} /> : <p className="muted center">{t('search.intro')}</p>}
    </>
  );
}
