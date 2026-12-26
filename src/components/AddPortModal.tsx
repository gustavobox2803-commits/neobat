import { FormEvent, useState } from 'react';
import { X } from 'lucide-react';
import { GameEntry, GameGenre } from '../types';

interface AddPortModalProps {
  onClose: () => void;
  onAdd: (game: GameEntry) => void;
}

const GENRES: GameGenre[] = [
  'Ação',
  'Aventura',
  'Plataforma',
  'RPG',
  'Corrida',
  'Luta',
  'Tiro',
  'Esportes',
  'Puzzle',
];

const ACCENTS = ['#e59a32', '#4c8dff', '#cf5368', '#3fa96e', '#9c7de8', '#d96b38'];

export function AddPortModal({ onClose, onAdd }: AddPortModalProps) {
  const [title, setTitle] = useState('');
  const [execPath, setExecPath] = useState('./roms/ports/MeuJogo/Jogo.exe');
  const [execType, setExecType] = useState<'.exe' | '.bat' | '.sh'>('.exe');
  const [launchArgs, setLaunchArgs] = useState('--fullscreen');
  const [genre, setGenre] = useState<GameGenre>('Ação');
  const [year, setYear] = useState('2024');
  const [players, setPlayers] = useState('1P');
  const [developer, setDeveloper] = useState('Port Nativo');
  const [description, setDescription] = useState(
    'Jogo de PC ou port nativo integrado diretamente ao carrossel NeoBat com mapeamento automático de controle.'
  );
  const [accentHex, setAccentHex] = useState(ACCENTS[0]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const newPort: GameEntry = {
      id: `port-${slug}-${Date.now()}`,
      systemId: 'ports',
      title: title.trim(),
      genre,
      year: Math.max(1980, Math.min(2030, Number(year) || 2024)),
      players,
      developer: developer.trim() || 'Independente',
      publisher: 'Local',
      rating: 4.5,
      romPath: execPath.trim() || `./roms/ports/${slug}${execType}`,
      launchArgs: launchArgs.trim(),
      description: description.trim(),
      accentHex,
      coverSecondaryHex: '#181c24',
      snapScene:
        genre === 'Corrida'
          ? 'racing'
          : genre === 'Luta'
            ? 'fighting'
            : genre === 'Tiro'
              ? 'shooter'
              : genre === 'RPG'
                ? 'rpg'
                : 'platform',
      miniEngine:
        genre === 'Tiro'
          ? 'shooter'
          : genre === 'Luta'
            ? 'breaker'
            : genre === 'RPG'
              ? 'maze'
              : 'runner',
      isPort: true,
      executableType: execType,
      playCount: 0,
      totalMinutes: 0,
      achievements: [
        {
          id: `ra-${slug}-launch`,
          title: 'Execução Direta',
          description: `Inicie ${title.trim()} pela primeira vez.`,
          points: 5,
          triggerType: 'launch',
        },
      ],
    };
    onAdd(newPort);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 animate-fade-fast"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
              Adicionar Port ou Jogo de PC
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Adicione executáveis .exe, scripts .bat ou pacotes PortMaster (.sh) à sua biblioteca.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto retro-scroll">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Nome do Jogo
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Hollow Knight ou Cuphead"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Caminho Relativo do Executável
              </label>
              <input
                type="text"
                value={execPath}
                onChange={(e) => setExecPath(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs font-mono-tech text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Formato
              </label>
              <select
                value={execType}
                onChange={(e) => setExecType(e.target.value as '.exe' | '.bat' | '.sh')}
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              >
                <option value=".exe">.exe</option>
                <option value=".bat">.bat</option>
                <option value=".sh">.sh</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Argumentos de Inicialização (opcional)
            </label>
            <input
              type="text"
              value={launchArgs}
              onChange={(e) => setLaunchArgs(e.target.value)}
              placeholder="--fullscreen --xinput"
              className="w-full px-3.5 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs font-mono-tech text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Gênero
              </label>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value as GameGenre)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              >
                {GENRES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Ano
              </label>
              <input
                type="number"
                min={1980}
                max={2030}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Jogadores
              </label>
              <select
                value={players}
                onChange={(e) => setPlayers(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              >
                <option value="1P">1P</option>
                <option value="1-2P">1-2P</option>
                <option value="1-4P">1-4P</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Desenvolvedora
              </label>
              <input
                type="text"
                value={developer}
                onChange={(e) => setDeveloper(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Cor da Capa
              </label>
              <div className="flex items-center gap-2 pt-1">
                {ACCENTS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAccentHex(hex)}
                    className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                      accentHex === hex ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[var(--bg-surface)]' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Selecionar cor ${hex}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Descrição Curta
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] hover:brightness-110 cursor-pointer"
            >
              Adicionar à Biblioteca
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
