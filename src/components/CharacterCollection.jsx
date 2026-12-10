import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { targetsConfig } from '../config/targetsConfig';
import CharacterDetailModal from './CharacterDetailModal';
import CharacterTurntable from './CharacterTurntable';
import './CharacterCollection.css';

export default function CharacterCollection() {
  const { t, i18n } = useTranslation();
  const thai = i18n.language.startsWith('th');
  const [page, setPage] = useState(0);
  const [selected, select] = useState(null);
  const pageSize = 3;
  const pages = Math.ceil(targetsConfig.length / pageSize);
  return <main className="app-container character-index">
    <header><a href="./">{thai ? '‹ หน้าแรก' : '‹ Home'}</a><h1 className="book-title">{thai ? 'สารบัญตัวละคร' : 'Character collection'}</h1>
      <p>{targetsConfig.length} {thai ? 'ตัวละคร · แตะเพื่อดูโมเดลและข้อมูล' : 'characters · Select to explore the model and story'}</p></header>
    {!selected && <section className="index-grid">
      {targetsConfig.slice(page * pageSize, (page + 1) * pageSize).map(({ id, data }) => {
        const name = t('targets.' + id + '.name', { defaultValue: data.name });
        const inspect = () => select({ ...data, id });
        return <article key={id}>
          <CharacterTurntable modelUrl={data.model} scale={data.scale} speed={data.speed} animate onInspect={inspect} />
          <button onClick={inspect}>{name} <span aria-hidden="true">›</span></button>
        </article>;
      })}
    </section>}
    <nav aria-label={thai ? 'หน้าสารบัญ' : 'Collection pages'}>
      <button disabled={!page} onClick={() => setPage(page - 1)}>{thai ? 'ก่อนหน้า' : 'Previous'}</button>
      <span aria-live="polite">{page + 1} / {pages}</span>
      <button disabled={page + 1 === pages} onClick={() => setPage(page + 1)}>{thai ? 'ถัดไป' : 'Next'}</button>
    </nav>
    {selected && <CharacterDetailModal character={selected} onClose={() => select(null)} />}
  </main>;
}
