import type { DocKind } from '../lib/docs/formats';

const LABEL: Record<DocKind, string> = { pdf: 'PDF', word: 'W', excel: 'X', powerpoint: 'P', image: '🖼', video: '▶', text: 'TXT' };

export const DocBadge = ({ kind }: { kind: DocKind }) => <span className={`doc-badge ${kind}`} aria-hidden>{LABEL[kind]}</span>;
