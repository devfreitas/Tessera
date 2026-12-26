/** a mesa de jogo: monta o HTML do tabuleiro (src/board) e liga os módulos dele */
import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide';
import boardMarkup from '../board/board.html?raw';
import { BoardOpening } from '../components/common/BoardOpening';
import { Icon } from '../components/common/Icon';

interface Props {
  userName?: string;
  onLoadError: (message: string) => void;
}

export function GameScreen({ userName, onLoadError }: Props) {
  const [leaving, setLeaving] = useState(false); // animação de "fechar a board" antes de voltar às Crônicas

  // o tabuleiro lê o nome daqui para assinar rolagens
  if (userName) {
    (window as unknown as { __TESSERA_USER_NAME?: string }).__TESSERA_USER_NAME = userName;
    try {
      localStorage.setItem('tessera:userName', userName);
    } catch {
      /* armazenamento bloqueado: segue sem lembrar o nome */
    }
  }

  useEffect(() => {
    let cancelled = false;
    import('../board/index')
      .then((m) => {
        if (!cancelled) m.startBoard();
      })
      .catch((err) => {
        console.error('[TESSERA] Falha ao iniciar tabuleiro:', err);
        if (!cancelled) {
          onLoadError('Não foi possível carregar o tabuleiro: ' + (err instanceof Error ? err.message : String(err)));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []); // o tabuleiro é ligado uma única vez, quando a tela abre

  const leave = () => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(() => {
      location.href = '/cronicas';
    }, 820);
  };

  return (
    <>
      <button
        className="leave-game"
        aria-label="Voltar para as Crônicas"
        title="Voltar para as Crônicas"
        disabled={leaving}
        onClick={leave}
      >
        <Icon node={ArrowLeft} size="20" />
      </button>
      {leaving && (
        <div className="board-closing" aria-hidden="true">
          <i className="bc-l" />
          <i className="bc-r" />
          <b className="bc-seam" />
          <span className="bc-gem" />
        </div>
      )}
      <BoardOpening />
      <div
        id="legacy-app"
        className="min-h-screen w-full bg-tera-bg text-tera-text"
        dangerouslySetInnerHTML={{ __html: boardMarkup }}
      />
    </>
  );
}
