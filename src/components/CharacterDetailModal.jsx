import React, { useLayoutEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles, BookOpen, Compass, Palette } from 'lucide-react';
import './CharacterDetailModal.css';
import CharacterTurntable from './CharacterTurntable';

function focusSheetHeading(node) { node?.focus({ preventScroll: true }); }

import CardPreview from './CardPreview';

export function CharacterDetailModal({ character, onClose, isGatheringParticles }) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('story'); // 'story' | 'concept' | 'inspiration' | 'colorMeaning'

  const [closing, setClosing] = useState(false);
  const infoBackButton = React.useRef(null);
  const stage = React.useRef(null);
  const [details, setDetails] = useState(false);
  const [detailsClosing, setDetailsClosing] = useState(false);
  const [cardViewerOpen, setCardViewerOpen] = useState(false);
  const [cardCloseSignal, requestCardClose] = useState(0);



  useLayoutEffect(() => {
    if (details || !stage.current) return;
    const card = stage.current.closest('.encounter-card');
    const backdrop = card.parentElement;
    function positionClose() {
      // Inset the close control toward the upper-right shoulder of the model.
      backdrop.style.setProperty('--model-close-top', (card.offsetTop + 29) + 'px');
      backdrop.style.setProperty('--model-close-right', (backdrop.clientWidth - card.offsetLeft - card.offsetWidth + 38) + 'px');
    }
    positionClose();
    const observer = new ResizeObserver(positionClose);
    observer.observe(card);
    observer.observe(backdrop);
    return () => observer.disconnect();
  }, [details, character?.id]);

  function dismiss() {
    if (cardViewerOpen) {
      requestCardClose(value => value + 1);
      return;
    }
    if (details) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setDetails(false);
        setDetailsClosing(false);
        requestAnimationFrame(() => stage.current?.querySelector('.model-spark')?.focus({preventScroll:true}));
      } else {
        setDetailsClosing(true);
      }
    } else {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) onClose();
      else setClosing(true);
    }
  }

  if (!character) return null;

  // Dynamically resolve character translation for current language so changing language immediately reflects
  const targetId = character.id;
  const translated = targetId ? (t(`targets.${targetId}`, { returnObjects: true }) || {}) : {};
  const charData = {
    ...character,
    name: translated.name || character.name || character.title,
    title: translated.title || character.title,
    story: translated.story || character.story,
    concept: translated.concept || character.concept,
    inspiration: translated.inspiration || character.inspiration,
    colorMeaning: translated.colorMeaning || character.colorMeaning,
  };

  return (
    <div 
      className={`char-modal-backdrop ${isGatheringParticles ? 'particles-gathering' : 'particles-completed'}${closing ? ' is-closing' : ''}`}
      onAnimationEnd={e => { if (closing && e.target === e.currentTarget && e.animationName === 'encounter-release') onClose(); }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          dismiss();
        }
      }}
    >
        {/* Close Button */}
        <button 
          ref={infoBackButton}
          style={{visibility: cardViewerOpen ? "hidden" : undefined}}
          className={"char-close-btn encounter-close" + (details && !detailsClosing ? " for-info" : "")} 
          onClick={(e) => {
            e.stopPropagation();
            dismiss();
          }} 
          aria-label={details ? t('returnToCharacter') : t('close')}
        >
          <span className="close-strokes" aria-hidden="true"><i /><i /></span>
        </button>

      <div 
        className="char-card-container encounter-card"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Shimmering Gold Frame Overlay */}
        <div className="char-card-kanok tl"></div>
        <div className="char-card-kanok tr"></div>
        <div className="char-card-kanok bl"></div>
        <div className="char-card-kanok br"></div>

        <div ref={stage} className={'encounter-stage' + (details && !detailsClosing ? ' inspecting' : '') + (detailsClosing ? ' morphing-out' : '')} inert={details}>
        <CharacterTurntable
          onInspect={() => setDetails(true)}
          portrait={character.image}
          modelUrl={character.model}
          scale={character.scale}
          animate={character.animate}
          speed={character.speed}
        />

        {/* Character Name & Badge */}
        <div className="char-meta">
          <span className="char-badge">
            <Sparkles size={13} />
            {t('lannaGuardian')}
          </span>
          <h2 className="char-name">{charData.name || charData.title}</h2>
        </div>

        </div>
        {details && <section
          className={`character-sheet${detailsClosing ? ' is-sheet-closing' : ''}`}
          aria-label={t('openCharacterInfo')}
          onTransitionEnd={e => {
            if (detailsClosing && e.target === e.currentTarget && e.propertyName === 'transform') {
              setDetails(false);
              setDetailsClosing(false);
              requestAnimationFrame(() => stage.current?.querySelector('.model-spark')?.focus({preventScroll:true}));
            }
          }}
        >
        <h2 className="char-name" tabIndex={-1} ref={focusSheetHeading}>{charData.name}</h2>
        {/* Information Category Navigation Tabs */}
        {character.card && <CardPreview origin={infoBackButton} image={character.card} backImage={character.cardBack} name={charData.name}
          onOpenChange={setCardViewerOpen} closeSignal={cardCloseSignal} />}
        <div className="char-nav-tabs">
          <button 
            className={`char-tab-btn ${activeTab === 'story' ? 'active' : ''}`}
            onClick={() => setActiveTab('story')}
          >
            <BookOpen size={14} />
            <span>{t('tabStory')}</span>
          </button>
          <button 
            className={`char-tab-btn ${activeTab === 'concept' ? 'active' : ''}`}
            onClick={() => setActiveTab('concept')}
          >
            <Compass size={14} />
            <span>{t('tabConcept')}</span>
          </button>
          <button 
            className={`char-tab-btn ${activeTab === 'inspiration' ? 'active' : ''}`}
            onClick={() => setActiveTab('inspiration')}
          >
            <Sparkles size={14} />
            <span>{t('tabInspiration')}</span>
          </button>
          <button 
            className={`char-tab-btn ${activeTab === 'colorMeaning' ? 'active' : ''}`}
            onClick={() => setActiveTab('colorMeaning')}
          >
            <Palette size={14} />
            <span>{t('tabColors')}</span>
          </button>
        </div>

        {/* Tab Content Body with Progressive Text Flow */}
        <div className="char-body-content">
          {[
            ['story', 'labelStory'],
            ['concept', 'labelConcept'],
            ['inspiration', 'labelInspiration'],
            ['colorMeaning', 'labelColors'],
          ].map(([key, label]) => (
            <div key={key} className="tab-pane" aria-hidden={activeTab !== key}>
              <h4 className="section-label">{t(label)}</h4>
              <p className="section-text">{charData[key]}</p>
            </div>
          ))}
        </div>

        <div className="char-modal-footer">
          <button 
            className="confirm-dismiss-btn" 
            onClick={(e) => {
              e.stopPropagation();
              dismiss();
            }}
          >
            <span>{t('close')}</span>
          </button>
        </div>
        </section>}

      </div>
    </div>
  );
}

export default CharacterDetailModal;
