/**
 * Preload: registra o plugin que mocka .vue e estilos para o dynamic import das stories.
 * Deve ser carregado via bunfig.toml antes do generate-catalog.ts.
 */
import { plugin } from 'bun';

const SIGMAUI_DS_PATH = Bun.env.SIGMAUI_DS_PATH
  ?? new URL('../../pd-sigmaui-ds', import.meta.url).pathname;
const SIGMAUI_SRC_ROOT = `${SIGMAUI_DS_PATH}/src`;

plugin({
  name: 'stories-mock',
  setup(build) {
    const empty = () => ({ contents: 'export default {}', loader: 'js' as const });
    const emptyStyle = () => ({ contents: '', loader: 'js' as const });

    build.onLoad({ filter: /\.vue$/ }, empty);
    build.onLoad({ filter: /\.(css|scss|sass|less|styl)$/ }, emptyStyle);

    build.onResolve({ filter: /^@\// }, (args) => ({
      path: `${SIGMAUI_SRC_ROOT}/${args.path.slice(2)}`,
    }));
  },
});
