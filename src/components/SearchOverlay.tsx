import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Search, Star, X } from 'lucide-react';
import { GameEntry, SystemEntry } from '../types';

interface SearchOverlayProps {
  games: GameEntry[];
  systems: SystemEntry[];
  onClose: () => void;
  onSelectGame: (game: GameEntry) => void;
  onLaunchGame: (game: GameEntry) => void;
}

export function SearchOverlay({
  games,
  systems,
  onClose,
  onSelectGame,
  onLaunchGame,
}: SearchOverlayProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [genreFilter, setGenreFilter] = useState<string>('Todos');
  const [playerFilter, setPlayerFilter] = useState<string>('Todos');
  const [decadeFilter, setDecadeFilter] = useState<string>('Todos');

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const systemMap = useMemo(() => {
    const map: Record<string, SystemEntry> = {};
    systems.forEach((s) => (map[s.id] = s));
    return map;
  }, [systems]);

  const genres = useMemo(
    () => ['Todos', ...Array.from(new Set(games.map((g) => g.genre))).sort()],
    [games]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return games.filter((g) => {
      if (q) {
        const sysName = systemMap[g.systemId]?.name.toLowerCase() ?? '';
        const match =
          g.title.toLowerCase().includes(q) ||
          g.developer.toLowerCase().includes(q) ||
          g.genre.toLowerCase().includes(q) ||
          String(g.year).includes(q) ||
          sysName.includes(q);
        if (!match) return false;
      }
      if (genreFilter !== 'Todos' && g.genre !== genreFilter) return false;
      if (playerFilter === '1P' && g.players !== '1P') return false;
      if (playerFilter === 'Multiplayer' && g.players === '1P') return false;
      if (playerFilter === '4P' && !g.players.includes('4P')) return false;
      if (decadeFilter === '1990s' && (g.year < 1990 || g.year > 1999)) return false;
      if (decadeFilter === '2000s' && (g.year < 2000 || g.year > 2009)) return false;
      if (decadeFilter === '2010+' && g.year < 2010) return false;
      return true;
    });
  }, [games, query, genreFilter, playerFilter, decadeFilter, systemMap]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-start justify-center pt-14 p-4 animate-fade-fast"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nome, console, gênero, ano ou desenvolvedora..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
            aria-label="Fechar busca"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Smart Filters */}
        <div className="px-5 py-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center gap-3 bg-[var(--bg-canvas)]/50">
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <label htmlFor="f-genre">Gênero</label>
            <select
              id="f-genre"
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            >
              {genres.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <label htmlFor="f-year">Época</label>
            <select
              id="f-year"
              value={decadeFilter}
              onChange={(e) => setDecadeFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            >
              <option value="Todos">Todos os anos</option>
              <option value="1990s">Anos 90</option>
              <option value="2000s">Anos 2000</option>
              <option value="2010+">2010 ou mais</option>
            </select>
          </div>
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <label htmlFor="f-players">Jogadores</label>
            <select
              id="f-players"
              value={playerFilter}
              onChange={(e) => setPlayerFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            >
              <option value="Todos">Qualquer</option>
              <option value="1P">1 Jogador</option>
              <option value="Multiplayer">Multiplayer (2P+)</option>
              <option value="4P">Até 4 Jogadores</option>
            </select>
          </div>
          <span className="ml-auto text-xs text-[var(--text-muted)] tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'resultado' : 'resultados'}
          </span>
        </div>

        {/* Results */}
        <div className="overflow-y-auto retro-scroll divide-y divide-[var(--border-subtle)]">
          {filtered.length === 0 ? (
            <div className="py-12 px-6 text-center text-sm text-[var(--text-secondary)]">
              Nenhum jogo encontrado com os filtros atuais.
            </div>
          ) : (
            filtered.map((game) => {
              const sys = systemMap[game.systemId];
              return (
                <div
                  key={game.id}
                  className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectGame(game);
                      onClose();
                    }}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-[var(--text-primary)] truncate">
                        {game.title}
                      </span>
                      {game.favorite && (
                        <Star className="w-3.5 h-3.5 fill-[var(--accent)] text-[var(--accent)] shrink-0" />
                      )}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums truncate">
                      {sys?.name} · {game.genre} · {game.year} · {game.players}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onLaunchGame(game);
                      onClose();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-[var(--accent)] text-[var(--accent-fg)] hover:brightness-110 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Jogar
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
