import React, { useState, useEffect, useRef } from 'react';
import { geneLabel } from '../utils/geneLabel';
import DataSourcesPanel from './DataSourcesPanel';
import '../styles/Sidebar.css';

const SPECIES_META = {
  human: { common: 'Human', scientific: 'Homo sapiens', kingdom: 'Animalia' },
  mouse: { common: 'Mouse', scientific: 'Mus musculus', kingdom: 'Animalia' },
  arabidopsis: { common: 'Arabidopsis', scientific: 'Arabidopsis thaliana', kingdom: 'Plantae' },
  tomato: { common: 'Tomato', scientific: 'Solanum lycopersicum', kingdom: 'Plantae' },
  petunia: { common: 'Petunia', scientific: 'Petunia axillaris', kingdom: 'Plantae' },
  rice: { common: 'Rice', scientific: 'Oryza sativa', kingdom: 'Plantae' },
};

const KINGDOM_ORDER = ['Animalia', 'Plantae', 'Other'];

function groupSpecies(presentSymbols) {
  const byKingdom = {};
  presentSymbols.forEach((symbol) => {
    const meta = SPECIES_META[symbol] || {};
    const kingdom = meta.kingdom || 'Other';
    const common = meta.common || symbol.charAt(0).toUpperCase() + symbol.slice(1);
    (byKingdom[kingdom] = byKingdom[kingdom] || []).push({
      symbol, common, scientific: meta.scientific || '',
    });
  });
  Object.values(byKingdom).forEach((list) => list.sort((a, b) => a.common.localeCompare(b.common)));
  const kingdoms = KINGDOM_ORDER
    .filter((k) => byKingdom[k])
    .map((k) => ({ id: k, label: k }));
  return { byKingdom, kingdoms };
}

export default function Sidebar({ filters, onFilterChange, onGeneSearch, loading, selectedGene, isStaticNetwork = false, mobileOpen = false, onMobileClose }) {
  const [collapsed, setCollapsed] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedKingdoms, setSelectedKingdoms] = useState(new Set(filters.kingdom));
  const [selectedSpecies, setSelectedSpecies] = useState(new Set(filters.species));
  const [regulationTypes, setRegulationTypes] = useState(new Set(filters.regulationType));
  const [confidence, setConfidence] = useState(filters.minConfidence);
  const [includeInferred, setIncludeInferred] = useState(filters.includeInferred !== false);
  const [direction, setDirection] = useState(filters.direction);
  // maxDepth is fixed at 1; expand/collapse is handled by clicking nodes in the graph
  const [speciesByKingdom, setSpeciesByKingdom] = useState({});
  const [kingdoms, setKingdoms] = useState([]);
  const [showDataSources, setShowDataSources] = useState(false);
  const [stats, setStats] = useState(null);
  const searchInputRef = useRef(null);
  const suggestionsRef = useRef(null);

  useEffect(() => {
    fetch('/api/v1/stats')
      .then((r) => r.json())
      .then((stats) => {
        setStats(stats);
        const { byKingdom, kingdoms } = groupSpecies(stats.species_list || []);
        setSpeciesByKingdom(byKingdom);
        setKingdoms(kingdoms);
      })
      .catch((err) => console.error('Failed to load species list:', err));
  }, []);

  useEffect(() => {
    setSelectedKingdoms(new Set(filters.kingdom));
    setSelectedSpecies(new Set(filters.species));
    setRegulationTypes(new Set(filters.regulationType));
    setConfidence(filters.minConfidence);
    setIncludeInferred(filters.includeInferred !== false);
    setDirection(filters.direction);
  }, [filters]);

  useEffect(() => {
    if (searchInput.length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        let url = `/api/v1/genes/search?q=${encodeURIComponent(searchInput)}&limit=10`;
        if (selectedSpecies.size === 1) {
          url += `&species=${[...selectedSpecies][0]}`;
        }
        const response = await fetch(url);
        const data = await response.json();
        let results = data.results || [];
        if (selectedSpecies.size > 1) {
          results = results.filter(g => selectedSpecies.has(g.species));
        }
        setSuggestions(results);
      } catch (err) {
        console.error('Search error:', err);
        setSuggestions([]);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, selectedSpecies]);

  const handleSearch = (gene) => {
    onGeneSearch(gene.symbol, gene);
    setSearchInput('');
    setSuggestions([]);
    setShowSuggestions(false);
    onMobileClose?.();
  };

  const handleKingdomToggle = (kingdom) => {
    const newKingdoms = new Set(selectedKingdoms);
    if (newKingdoms.has(kingdom)) {
      newKingdoms.delete(kingdom);
    } else {
      newKingdoms.add(kingdom);
    }
    setSelectedKingdoms(newKingdoms);

    if (!newKingdoms.has(kingdom)) {
      const newSpecies = new Set(selectedSpecies);
      speciesByKingdom[kingdom]?.forEach(s => newSpecies.delete(s.symbol));
      setSelectedSpecies(newSpecies);
      onFilterChange({
        ...filters,
        kingdom: Array.from(newKingdoms),
        species: Array.from(newSpecies),
      });
      return;
    }

    onFilterChange({
      ...filters,
      kingdom: Array.from(newKingdoms),
      species: Array.from(selectedSpecies),
    });
  };

  const handleSpeciesToggle = (species) => {
    const newSpecies = new Set(selectedSpecies);
    if (newSpecies.has(species)) {
      newSpecies.delete(species);
    } else {
      newSpecies.add(species);
    }
    setSelectedSpecies(newSpecies);

    onFilterChange({
      ...filters,
      species: Array.from(newSpecies)
    });
  };

  const handleRegulationTypeToggle = (type) => {
    const newTypes = new Set(regulationTypes);
    if (newTypes.has(type)) {
      newTypes.delete(type);
    } else {
      newTypes.add(type);
    }
    setRegulationTypes(newTypes);

    onFilterChange({
      ...filters,
      regulationType: Array.from(newTypes)
    });
  };

  const handleConfidenceChange = (e) => {
    const value = parseFloat(e.target.value);
    setConfidence(value);
    onFilterChange({ ...filters, minConfidence: value });
  };

  const handleInferredToggle = () => {
    const value = !includeInferred;
    setIncludeInferred(value);
    onFilterChange({ ...filters, includeInferred: value });
  };

  const handleDirectionChange = (e) => {
    setDirection(e.target.value);
    onFilterChange({ ...filters, direction: e.target.value });
  };


  const getVisibleSpecies = () => {
    const visible = [];
    selectedKingdoms.forEach(kingdom => {
      visible.push(...(speciesByKingdom[kingdom] || []));
    });
    return visible;
  };

  if (collapsed) {
    return (
      <div className={`sidebar sidebar-collapsed${mobileOpen ? ' mobile-open' : ''}`}>
        <button className="sidebar-expand-btn" onClick={() => setCollapsed(false)} title="Expand sidebar">
          <span className="sidebar-expand-icon">&#9654;</span>
        </button>
        <button
          className="sidebar-collapsed-search"
          onClick={() => { setCollapsed(false); setTimeout(() => searchInputRef.current?.focus(), 100); }}
          title="Search genes"
        >
          &#128269;
        </button>
        {selectedGene && (
          <div className="sidebar-collapsed-gene" title={selectedGene.symbol || selectedGene.id}>
            <span className="sidebar-collapsed-gene-label">
              {(selectedGene.symbol || selectedGene.id || '').slice(0, 6)}
            </span>
            <span className="sidebar-collapsed-species">{selectedGene.species?.slice(0, 4)}</span>
          </div>
        )}
        {stats && (
          <div className="sidebar-collapsed-stats">
            <span title={`${stats.species} species`}>{stats.species}sp</span>
            <span title={`${stats.genes?.toLocaleString()} genes`}>{(stats.genes / 1000).toFixed(0)}k</span>
          </div>
        )}
        <DataSourcesPanel open={showDataSources} onClose={() => setShowDataSources(false)} />
      </div>
    );
  }

  return (
    <aside className={`sidebar${mobileOpen ? ' mobile-open' : ''}`} aria-label="Gene search and network filters">
      <div className="sidebar-header">
        <div>
          <span className="sidebar-eyebrow">Explore</span>
          <strong>Find a gene</strong>
        </div>
        <button className="sidebar-mobile-close" onClick={onMobileClose} aria-label="Close gene search">×</button>
        <button className="sidebar-collapse-btn" onClick={() => setCollapsed(true)} title="Collapse sidebar">
          <span className="sidebar-collapse-icon">&#9664;</span>
        </button>
      </div>

      <div className="sidebar-section sidebar-search-section">
        <div className="search-container">
          <div className="search-input-wrapper">
            <input
              ref={searchInputRef}
              type="text"
              className="search-input"
              placeholder="Symbol, name, or locus…"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              disabled={loading}
            />
            {loading && <div className="search-spinner">&#10227;</div>}
          </div>

          {showSuggestions && suggestions.length > 0 && (() => {
            const symbolCounts = {};
            suggestions.forEach((g) => {
              const key = (g.symbol || '').toUpperCase();
              symbolCounts[key] = (symbolCounts[key] || 0) + 1;
            });
            return (
              <div className="suggestions-dropdown" ref={suggestionsRef}>
                {suggestions.map((gene) => {
                  const hasDupe = symbolCounts[(gene.symbol || '').toUpperCase()] > 1;
                  return (
                    <div
                      key={gene.id}
                      className="suggestion-item"
                      onClick={() => handleSearch(gene)}
                    >
                      <div className="suggestion-main">
                        <span className="suggestion-symbol">{geneLabel(gene).label}</span>
                        {gene.is_tf && <span className="tf-badge">TF</span>}
                        <span className="species-badge">{gene.species}</span>
                        {hasDupe && <span className="locus-tag">{gene.id}</span>}
                      </div>
                      <div className="suggestion-secondary">
                        {gene.name}
                      </div>
                      {gene.synonyms && gene.synonyms.length > 0 && (
                        <div className="suggestion-synonyms">
                          <span className="synonym-label">&#8776; Arabidopsis ortholog (inferred):</span>{' '}
                          {gene.synonyms.join(', ')}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
        <p className="sidebar-search-help">Choose a result to load its regulators and targets.</p>
      </div>

      <details className="sidebar-filter-details">
        <summary>
          <span>Network filters</span>
          <small>{selectedSpecies.size ? `${selectedSpecies.size} species selected` : `Confidence ≥ ${confidence.toFixed(2)}`}</small>
        </summary>
        <div className="sidebar-filter-body">
      {isStaticNetwork && <p className="sidebar-search-help">Filters apply to the published one-hop snapshot.</p>}
      <div className="sidebar-section">
        <h3 className="sidebar-title">Kingdom</h3>
        <div className="filter-group">
          {kingdoms.map((kingdom) => (
            <label key={kingdom.id} className="filter-item">
              <input
                type="checkbox"
                checked={selectedKingdoms.has(kingdom.id)}
                onChange={() => handleKingdomToggle(kingdom.id)}
              />
              <span>{kingdom.label}</span>
            </label>
          ))}
        </div>
      </div>

      {getVisibleSpecies().length > 0 && (
        <div className="sidebar-section">
          <h3 className="sidebar-title">Species</h3>
          <div className="filter-group">
            {getVisibleSpecies().map((species) => (
              <label key={species.symbol} className="filter-item">
                <input
                  type="checkbox"
                  checked={selectedSpecies.has(species.symbol)}
                  onChange={() => handleSpeciesToggle(species.symbol)}
                />
                <span>{species.common}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="sidebar-section">
        <h3 className="sidebar-title">Evidence</h3>
        <div className="filter-group">
          <label className="filter-item" title="Edges predicted by projecting the Arabidopsis network through orthology onto tomato/petunia — not measured">
            <input
              type="checkbox"
              checked={includeInferred}
              onChange={handleInferredToggle}
            />
            <span>Include inferred edges</span>
          </label>
        </div>
      </div>

      <div className="sidebar-section">
        <h3 className="sidebar-title">Regulation type</h3>
        <div className="filter-group">
          {['activation', 'repression', 'unknown'].map((type) => (
            <label key={type} className="filter-item">
              <input
                type="checkbox"
                checked={regulationTypes.has(type)}
                onChange={() => handleRegulationTypeToggle(type)}
              />
              <span style={{ textTransform: 'capitalize' }}>{type}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="sidebar-section">
        <h3 className="sidebar-title">Confidence threshold</h3>
        <input
          type="range"
          className="slider"
          min="0.3"
          max="0.9"
          step="0.05"
          value={confidence}
          onChange={handleConfidenceChange}
        />
        <div className="slider-value">&ge; {confidence.toFixed(2)}</div>
      </div>

      <div className="sidebar-section">
        <h3 className="sidebar-title">Regulation direction</h3>
        <select className="select-input" value={direction} onChange={handleDirectionChange}>
          <option value="both">Both (regulators & targets)</option>
          <option value="regulators">Regulators only</option>
          <option value="targets">Targets only</option>
        </select>
      </div>
        </div>
      </details>

      <div className="sidebar-info">
        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
          {stats ? (
            <>
              <div>{stats.species} species</div>
              <div>{stats.genes?.toLocaleString()} genes</div>
              <div>{stats.interactions?.toLocaleString()} interactions</div>
            </>
          ) : (
            <div>Loading&hellip;</div>
          )}
        </div>
        <button className="data-sources-btn" onClick={() => setShowDataSources(true)}>
          Data &amp; citations
        </button>
      </div>

      <DataSourcesPanel open={showDataSources} onClose={() => setShowDataSources(false)} />
    </aside>
  );
}
